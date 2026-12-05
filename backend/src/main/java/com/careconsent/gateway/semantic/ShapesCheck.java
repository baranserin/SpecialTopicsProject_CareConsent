package com.careconsent.gateway.semantic;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;

import org.apache.jena.graph.Graph;
import org.apache.jena.graph.Node;
import org.apache.jena.graph.Triple;
import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.riot.Lang;
import org.apache.jena.riot.RDFDataMgr;
import org.apache.jena.shacl.ShaclValidator;
import org.apache.jena.shacl.Shapes;
import org.apache.jena.shacl.ValidationReport;
import org.apache.jena.shacl.validation.ReportEntry;
import org.apache.jena.shacl.vocabulary.SHACL;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * Layer 2 of import validation: Jena SHACL with {@code semantic/shapes/careconsent-shapes.ttl} over the
 * mapped RDF together with the terminology catalogue ({@code semantic/ontology/terminology-catalogue.ttl}),
 * so that {@code cc:concept} must name a catalogue concept. Both files are read from the classpath, where
 * the build places them straight from the semantic module.
 */
@Component
public class ShapesCheck {

	/** One SHACL violation: the node shape, the property path (if any) and the shape's message. */
	public record ShapeViolation(String shape, String path, String message) {
	}

	private final Shapes shapes;

	private final Graph shapesGraph;

	private final Model catalogue;

	public ShapesCheck() {
		Model shapesModel = load("semantic/shapes/careconsent-shapes.ttl");
		this.shapesGraph = shapesModel.getGraph();
		this.shapes = Shapes.parse(shapesGraph);
		this.catalogue = load("semantic/ontology/terminology-catalogue.ttl");
	}

	/** The terminology catalogue (no patient data); loaded into every validation and query dataset. */
	public Model catalogue() {
		return catalogue;
	}

	/** Validates {@code data} (plus the catalogue). An empty list means the graph conforms. */
	public List<ShapeViolation> validate(Model data) {
		Model union = ModelFactory.createDefaultModel().add(catalogue).add(data);
		ValidationReport report = ShaclValidator.get().validate(shapes, union.getGraph());
		List<ShapeViolation> out = new ArrayList<>();
		if (report.conforms()) {
			return out;
		}
		for (ReportEntry entry : report.getEntries()) {
			out.add(new ShapeViolation(nodeShapeName(entry.source()),
					entry.resultPath() == null ? "" : shorten(entry.resultPath().toString()),
					entry.message() == null ? "constraint violated" : entry.message()));
		}
		return out;
	}

	/** Name of the node shape that owns {@code source}: itself if named, else the shape listing it in sh:property. */
	private String nodeShapeName(Node source) {
		Node owner = source;
		if (source != null && source.isBlank()) {
			List<Triple> parents = shapesGraph.find(Node.ANY, SHACL.property, source).toList();
			if (parents.isEmpty()) {
				parents = shapesGraph.find(Node.ANY, SHACL.sparql, source).toList();
			}
			if (!parents.isEmpty()) {
				owner = parents.get(0).getSubject();
			}
		}
		if (owner == null || !owner.isURI()) {
			return "shape";
		}
		String uri = owner.getURI();
		return uri.substring(uri.lastIndexOf('#') + 1);
	}

	private static String shorten(String path) {
		return path.replace("<" + FhirRdfMapper.NS, "cc:").replace(">", "");
	}

	private static Model load(String classpath) {
		Model m = ModelFactory.createDefaultModel();
		try (InputStream in = new ClassPathResource(classpath).getInputStream()) {
			RDFDataMgr.read(m, in, Lang.TURTLE);
		}
		catch (IOException ex) {
			throw new UncheckedIOException("cannot read " + classpath, ex);
		}
		return m;
	}
}
