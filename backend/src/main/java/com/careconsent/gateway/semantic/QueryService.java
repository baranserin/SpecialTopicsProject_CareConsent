package com.careconsent.gateway.semantic;

import java.io.StringReader;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Consumer;

import org.apache.jena.datatypes.xsd.XSDDatatype;
import org.apache.jena.query.ARQ;
import org.apache.jena.query.Dataset;
import org.apache.jena.query.DatasetFactory;
import org.apache.jena.query.ParameterizedSparqlString;
import org.apache.jena.query.Query;
import org.apache.jena.query.QueryExecution;
import org.apache.jena.query.QuerySolution;
import org.apache.jena.query.ResultSet;
import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.rdf.model.RDFNode;
import org.apache.jena.rdf.model.Resource;
import org.apache.jena.riot.Lang;
import org.apache.jena.riot.RDFDataMgr;
import org.apache.jena.riot.RiotException;
import org.apache.jena.util.ResourceUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;

/**
 * Runs one reviewed template (T1–T5) over exactly the versions the caller was allowed to decrypt
 * ({@code semantic/queries/README.md}, FR-16…FR-19, NFR-07).
 *
 * <p>Every call builds a fresh in-memory Jena dataset holding the terminology catalogue and the given
 * versions only, binds the parameters with {@link ParameterizedSparqlString} (IRI for the patient, typed
 * {@code xsd:dateTime} literals for the window, never string concatenation), executes with federated
 * {@code SERVICE} calls disabled, and closes the dataset in every outcome. {@code ?patient} is still
 * filtered by the template as a second line of defence against another patient's data.
 *
 * <p>Only the template's SELECT columns leave this class, with the source version as an opaque
 * versionId. Nothing here logs a value.
 */
@Service
public class QueryService {

	private static final Logger log = LoggerFactory.getLogger(QueryService.class);

	/** One granted version as stored: its id and the Turtle of its payload (subject {@link FhirRdfMapper#THIS_VERSION}). */
	public record QuerySource(Bytes32 versionId, String rdfTurtle) {

		@Override
		public String toString() {
			return "QuerySource[" + versionId + "]";
		}
	}

	/**
	 * The projection of one run.
	 *
	 * @param columns the template's SELECT variables in order
	 * @param rows one map per solution, column → value; {@code version} is the source versionId
	 * @param derivedFrom source version of each row, in row order ({@code prov:wasDerivedFrom})
	 * @param used every version loaded into the dataset ({@code prov:used})
	 */
	public record QueryResult(List<String> columns, List<Map<String, String>> rows, List<Bytes32> derivedFrom,
			List<Bytes32> used) {

		public boolean empty() {
			return rows.isEmpty();
		}

		@Override
		public String toString() {
			return "QueryResult[" + rows.size() + " row(s) from " + used.size() + " version(s)]";
		}
	}

	private final Model catalogue;

	private final AtomicLong opened = new AtomicLong();

	private final AtomicLong closed = new AtomicLong();

	/** Test seam (TC-QRY-003): sees the loaded dataset and may throw to simulate a failure after creation. */
	private volatile Consumer<Dataset> afterLoad = ds -> {
	};

	public QueryService(ShapesCheck shapes) {
		this.catalogue = shapes.catalogue();
	}

	/**
	 * @param template the reviewed template
	 * @param patientId the FHIR patient id bound to {@code ?patient}
	 * @param window the interval for T1, T4 and T5; ignored by T2 and T3
	 * @param sources the decrypted versions the grant covers, and nothing else
	 * @throws IntegrityException if a payload is not parseable Turtle (fail closed, no partial result)
	 */
	public QueryResult run(QueryTemplate template, String patientId, QueryWindow window, List<QuerySource> sources) {
		if (template.usesWindow() && window == null) {
			throw new IllegalArgumentException(template + " needs an evaluation window");
		}
		Dataset dataset = DatasetFactory.create();
		opened.incrementAndGet();
		try {
			Model graph = dataset.getDefaultModel();
			graph.add(catalogue);
			List<Bytes32> used = new ArrayList<>(sources.size());
			for (QuerySource source : sources) {
				graph.add(versionModel(source));
				used.add(source.versionId());
			}
			afterLoad.accept(dataset);

			ParameterizedSparqlString pss = new ParameterizedSparqlString(template.sparql());
			pss.setIri("patient", FhirRdfMapper.patientIri(patientId));
			if (template.usesWindow()) {
				pss.setLiteral("windowStart", window.start().toString(), XSDDatatype.XSDdateTime);
				pss.setLiteral("windowEnd", window.end().toString(), XSDDatatype.XSDdateTime);
			}
			Query query = pss.asQuery();
			if (!query.isSelectType()) {
				throw new IllegalStateException("template " + template + " is not a SELECT query");
			}
			List<String> columns = List.copyOf(query.getResultVars());
			List<Map<String, String>> rows = new ArrayList<>();
			List<Bytes32> derivedFrom = new ArrayList<>();
			try (QueryExecution exec = QueryExecution.dataset(dataset).query(query).set(ARQ.httpServiceAllowed, false)
					.build()) {
				ResultSet results = exec.execSelect();
				while (results.hasNext()) {
					QuerySolution solution = results.next();
					Map<String, String> row = new LinkedHashMap<>();
					for (String column : columns) {
						RDFNode value = solution.get(column);
						if (value != null) {
							row.put(column, "version".equals(column) ? versionIdOf(value).toHex() : text(value));
						}
					}
					rows.add(row);
					derivedFrom.add(versionIdOf(solution.get("version")));
				}
			}
			log.debug("Template {} returned {} row(s) from {} version(s)", template, rows.size(), used.size());
			return new QueryResult(columns, List.copyOf(rows), List.copyOf(derivedFrom), List.copyOf(used));
		}
		finally {
			dataset.close();
			closed.incrementAndGet();
		}
	}

	/** Datasets created so far; with {@link #datasetsClosed()} shows that none outlives its request. */
	public long datasetsOpened() {
		return opened.get();
	}

	public long datasetsClosed() {
		return closed.get();
	}

	void setAfterLoad(Consumer<Dataset> seam) {
		this.afterLoad = seam == null ? ds -> {
		} : seam;
	}

	private static Model versionModel(QuerySource source) {
		Model m = ModelFactory.createDefaultModel();
		try {
			RDFDataMgr.read(m, new StringReader(source.rdfTurtle()), null, Lang.TURTLE);
		}
		catch (RiotException ex) {
			throw new IntegrityException("a stored record payload is not valid Turtle");
		}
		Resource self = m.getResource(FhirRdfMapper.THIS_VERSION);
		ResourceUtils.renameResource(self, FhirRdfMapper.versionIri(source.versionId().toHex().substring(2)));
		return m;
	}

	private static Bytes32 versionIdOf(RDFNode node) {
		String prefix = FhirRdfMapper.versionIri("");
		if (node == null || !node.isURIResource() || !node.asResource().getURI().startsWith(prefix)) {
			throw new IntegrityException("a query row has no source version");
		}
		return Bytes32.of(HexFormat.of().parseHex(node.asResource().getURI().substring(prefix.length())));
	}

	private static String text(RDFNode node) {
		if (node.isLiteral()) {
			return node.asLiteral().getLexicalForm();
		}
		return node.isURIResource() ? node.asResource().getURI() : node.toString();
	}
}
