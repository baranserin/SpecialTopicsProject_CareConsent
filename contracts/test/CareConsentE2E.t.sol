// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {RecordRegistry} from "../src/RecordRegistry.sol";
import {IRecordRegistry} from "../src/interfaces/IRecordRegistry.sol";
import {ConsentManager} from "../src/ConsentManager.sol";
import {IConsentManager} from "../src/interfaces/IConsentManager.sol";
import {ResearchSettlement} from "../src/ResearchSettlement.sol";
import {IResearchSettlement} from "../src/interfaces/IResearchSettlement.sol";

/// @title CareConsentE2E
/// @notice End-to-end Foundry tests aligned with semantic/fixtures/valid/p01.ttl and docs/contract-interface.md.
contract CareConsentE2E is Test {
    RecordRegistry internal registry;
    ConsentManager internal consent;
    ResearchSettlement internal settlement;

    // Anvil local development accounts defined in docs/contract-interface.md section 6.
    address internal constant ADMIN = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;
    address internal constant GATEWAY = 0x70997970C51812dc3A010C7d01b50e0d17dc79C8;
    address internal constant PATIENT_P01 = 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC;
    address internal constant CLINICIAN_A = 0x90F79bf6EB2c4f870365E785982E1f101E93b906;
    address internal constant RESEARCHER = 0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65;
    address internal constant CLINICIAN_B = 0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc;

    uint64 internal constant INITIAL_TIME = 1_795_000_000;
    uint64 internal constant THIRTY_DAYS = 30 days;
    uint64 internal constant SEVEN_DAYS = 7 days;

    // Opaque versionIds precomputed in setUp() to avoid sha256 precompile interaction with vm.prank/expectRevert.
    bytes32 internal versionMs01;
    bytes32 internal versionMs04;
    bytes32 internal versionMs04Corr;
    bytes32 internal versionMs05;
    bytes32 internal versionA01;
    bytes32 internal versionC01;

    // Encrypted envelope SHA-256 digests and release receipt commitments.
    bytes32 internal digestMs01;
    bytes32 internal digestMs04;
    bytes32 internal digestMs04Corr;
    bytes32 internal digestMs05;
    bytes32 internal digestA01;
    bytes32 internal digestC01;
    bytes32 internal mutatedDigest;

    bytes32 internal receiptTreatment1;
    bytes32 internal receiptResearch1;
    bytes32 internal tamperedReceipt;

    // Canonical scope commitments.
    bytes32 internal scopeTreatmentMeds;
    bytes32 internal scopeWithAllergy;
    bytes32 internal scopeWithCorrection;
    bytes32 internal scopeResearchExport;

    function setUp() public {
        vm.warp(INITIAL_TIME);

        vm.startPrank(ADMIN);
        registry = new RecordRegistry();
        consent = new ConsentManager(GATEWAY);
        settlement = new ResearchSettlement(address(consent));
        settlement.mintTestCredits(RESEARCHER, 1000);
        vm.stopPrank();

        // Exact versionId derivation from semantic/tools/semref.py & docs/contract-interface.md section 3.1.
        versionMs01 = sha256("CareConsent:Version:v1:fixture:P01/ms01");
        versionMs04 = sha256("CareConsent:Version:v1:fixture:P01/ms04");
        versionMs04Corr = sha256("CareConsent:Version:v1:fixture:P01/ms04-corr");
        versionMs05 = sha256("CareConsent:Version:v1:fixture:P01/ms05");
        versionA01 = sha256("CareConsent:Version:v1:fixture:P01/a01");
        versionC01 = sha256("CareConsent:Version:v1:fixture:P01/c01");

        digestMs01 = sha256("aes-256-gcm-envelope:P01/ms01");
        digestMs04 = sha256("aes-256-gcm-envelope:P01/ms04");
        digestMs04Corr = sha256("aes-256-gcm-envelope:P01/ms04-corr");
        digestMs05 = sha256("aes-256-gcm-envelope:P01/ms05");
        digestA01 = sha256("aes-256-gcm-envelope:P01/a01");
        digestC01 = sha256("aes-256-gcm-envelope:P01/c01");
        mutatedDigest = sha256("aes-256-gcm-envelope:mutated");

        receiptTreatment1 = sha256("encrypted-release-receipt:treatment-1");
        receiptResearch1 = sha256("encrypted-release-receipt:research-1");
        tamperedReceipt = sha256("encrypted-release-receipt:tampered");

        // QF02 medication scope: {ms01, ms04, ms05} (excludes a01 and c01).
        bytes32[] memory meds = new bytes32[](3);
        meds[0] = versionMs01;
        meds[1] = versionMs04;
        meds[2] = versionMs05;
        scopeTreatmentMeds = _computeCanonicalScope(PATIENT_P01, meds);

        bytes32[] memory medsPlusAllergy = new bytes32[](4);
        medsPlusAllergy[0] = versionMs01;
        medsPlusAllergy[1] = versionMs04;
        medsPlusAllergy[2] = versionMs05;
        medsPlusAllergy[3] = versionA01;
        scopeWithAllergy = _computeCanonicalScope(PATIENT_P01, medsPlusAllergy);

        bytes32[] memory medsCorrected = new bytes32[](3);
        medsCorrected[0] = versionMs01;
        medsCorrected[1] = versionMs04Corr;
        medsCorrected[2] = versionMs05;
        scopeWithCorrection = _computeCanonicalScope(PATIENT_P01, medsCorrected);

        bytes32[] memory researchSet = new bytes32[](3);
        researchSet[0] = versionC01;
        researchSet[1] = versionMs04;
        researchSet[2] = versionMs05;
        scopeResearchExport = _computeCanonicalScope(PATIENT_P01, researchSet);
    }

    function _computeCanonicalScope(address patient, bytes32[] memory versions) internal pure returns (bytes32) {
        uint256 len = versions.length;
        for (uint256 i = 0; i < len; i++) {
            for (uint256 j = i + 1; j < len; j++) {
                if (versions[j] < versions[i]) {
                    bytes32 tmp = versions[i];
                    versions[i] = versions[j];
                    versions[j] = tmp;
                }
            }
        }
        return keccak256(abi.encode(patient, versions));
    }

    function _registerP01Records() internal {
        vm.startPrank(PATIENT_P01);
        registry.registerVersion(versionMs01, digestMs01, bytes32(0));
        registry.registerVersion(versionMs04, digestMs04, bytes32(0));
        registry.registerVersion(versionMs05, digestMs05, bytes32(0));
        registry.registerVersion(versionA01, digestA01, bytes32(0));
        registry.registerVersion(versionC01, digestC01, bytes32(0));
        vm.stopPrank();
    }

    // -------------------------------------------------------------------------
    // Test 1: Cross-Module 64-Hex VersionId Alignment with semantic/fixtures/valid/p01.ttl
    // -------------------------------------------------------------------------

    function test_E2E_CrossModuleVersionIdAlignmentWithP01Fixtures() public view {
        assertEq(versionMs01, bytes32(0xfca8e7e412c23f4a20dbc00a57e92119043ed868d48bbcbcdd111cf825d9d2cd));
        assertEq(versionMs04, bytes32(0xd48670f3190bb9e2089efd7c3c09d6bc712381fab2eeb214643155d065a2a5ca));
        assertEq(versionMs05, bytes32(0x4df60a40ccce78f06ef9271a5845ced190e6bedaf0796e07ffbf705817ca6b15));
        assertEq(versionA01, bytes32(0x4c324a13f8ac4978515a42ae7abcff492acc69e578d26cce1b8124d6ba3da4bd));
        assertEq(versionC01, bytes32(0x898377b301b749eebcf96ae7b008a76ac0631adcca64fd89358e24cd3b36ba72));
    }

    // -------------------------------------------------------------------------
    // Test 2: 30-Day Clinician Demo Flow, Release Receipt, & Automatic Expiry
    // -------------------------------------------------------------------------

    function test_E2E_ThirtyDayClinicianDemoFlowAndAutomaticExpiry() public {
        _registerP01Records();

        assertTrue(registry.verifyDigest(versionMs04, digestMs04));
        assertFalse(registry.verifyDigest(versionMs04, mutatedDigest));

        bytes32 grantId = keccak256("CareConsent:Grant:e2e:30d-treatment");
        uint64 expiresAt = INITIAL_TIME + THIRTY_DAYS;

        vm.prank(PATIENT_P01);
        consent.grantAccess(grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeTreatmentMeds, expiresAt);

        // Wrong clinician, wrong purpose, and unselected allergy version (a01) must all be denied.
        assertFalse(
            consent.isAccessAuthorized(grantId, CLINICIAN_B, IConsentManager.Purpose.Treatment, scopeTreatmentMeds)
        );
        assertFalse(
            consent.isAccessAuthorized(grantId, CLINICIAN_A, IConsentManager.Purpose.Research, scopeTreatmentMeds)
        );
        assertFalse(
            consent.isAccessAuthorized(grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeWithAllergy)
        );

        bytes32 rejectedReleaseId = keccak256("CareConsent:Release:e2e:rejected-allergy");
        vm.expectRevert(abi.encodeWithSelector(IConsentManager.ScopeMismatch.selector, grantId));
        vm.prank(GATEWAY);
        consent.recordRelease(
            rejectedReleaseId,
            grantId,
            CLINICIAN_A,
            IConsentManager.Purpose.Treatment,
            scopeWithAllergy,
            receiptTreatment1
        );
        assertFalse(consent.releaseExists(rejectedReleaseId));

        // T - 1 second: authorized clinician passes, gateway anchors release receipt.
        vm.warp(expiresAt - 1);
        assertTrue(
            consent.isAccessAuthorized(grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeTreatmentMeds)
        );

        bytes32 releaseId = keccak256("CareConsent:Release:e2e:treatment-1");
        vm.prank(GATEWAY);
        consent.recordRelease(
            releaseId, grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeTreatmentMeds, receiptTreatment1
        );

        assertTrue(consent.releaseExists(releaseId));
        assertTrue(consent.verifyReceiptCommitment(releaseId, receiptTreatment1));
        assertFalse(consent.verifyReceiptCommitment(releaseId, tamperedReceipt));

        // Exactly T: automatic expiry blocks subsequent releases while historical receipt remains verifiable.
        vm.warp(expiresAt);
        assertEq(uint8(consent.getGrantStatus(grantId)), uint8(IConsentManager.GrantStatus.Expired));
        assertFalse(
            consent.isAccessAuthorized(grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeTreatmentMeds)
        );

        bytes32 postExpiryReleaseId = keccak256("CareConsent:Release:e2e:post-expiry");
        vm.expectRevert(abi.encodeWithSelector(IConsentManager.GrantIsExpired.selector, grantId));
        vm.prank(GATEWAY);
        consent.recordRelease(
            postExpiryReleaseId,
            grantId,
            CLINICIAN_A,
            IConsentManager.Purpose.Treatment,
            scopeTreatmentMeds,
            receiptTreatment1
        );
        assertFalse(consent.releaseExists(postExpiryReleaseId));
        assertTrue(consent.verifyReceiptCommitment(releaseId, receiptTreatment1));
    }

    // -------------------------------------------------------------------------
    // Test 3: Correction Version Isolation & Concurrent Revocation (Fail-Closed)
    // -------------------------------------------------------------------------

    function test_E2E_CorrectionVersionAndConcurrentRevocationFailClosed() public {
        _registerP01Records();

        bytes32 grantId = keccak256("CareConsent:Grant:e2e:correction-and-revoke");
        uint64 expiresAt = INITIAL_TIME + THIRTY_DAYS;
        vm.prank(PATIENT_P01);
        consent.grantAccess(grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeTreatmentMeds, expiresAt);

        // Patient registers a correction for ms04; original ms04 stays intact and old grant does not auto-expand.
        vm.prank(PATIENT_P01);
        registry.registerVersion(versionMs04Corr, digestMs04Corr, versionMs04);

        assertEq(registry.getVersion(versionMs04).ciphertextDigest, digestMs04);
        assertEq(registry.getVersion(versionMs04Corr).replacesVersionId, versionMs04);
        assertFalse(
            consent.isAccessAuthorized(grantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeWithCorrection)
        );

        // Simulate concurrent revocation before gateway's final recordRelease check.
        vm.prank(PATIENT_P01);
        consent.revokeGrant(grantId);

        bytes32 releaseAfterRevoke = keccak256("CareConsent:Release:e2e:after-revoke");
        vm.expectRevert(abi.encodeWithSelector(IConsentManager.GrantIsRevoked.selector, grantId));
        vm.prank(GATEWAY);
        consent.recordRelease(
            releaseAfterRevoke,
            grantId,
            CLINICIAN_A,
            IConsentManager.Purpose.Treatment,
            scopeTreatmentMeds,
            receiptTreatment1
        );
        assertFalse(consent.releaseExists(releaseAfterRevoke));
    }

    // -------------------------------------------------------------------------
    // Test 4: Compensated Research Sharing, Idempotent Settlement, & Refunds
    // -------------------------------------------------------------------------

    function test_E2E_CompensatedResearchSharingIdempotentSettlementAndRefunds() public {
        _registerP01Records();

        bytes32 reqApproved = keccak256("CareConsent:ResearchRequest:e2e:approved");
        bytes32 reqRefused = keccak256("CareConsent:ResearchRequest:e2e:refused");
        bytes32 reqExpired = keccak256("CareConsent:ResearchRequest:e2e:expired");
        uint256 fee = 250;
        uint64 reqExpiry = INITIAL_TIME + SEVEN_DAYS;

        // Researcher funds three requests: 1000 -> 250 remaining.
        vm.startPrank(RESEARCHER);
        settlement.fundResearchRequest(reqApproved, PATIENT_P01, scopeResearchExport, fee, reqExpiry);
        settlement.fundResearchRequest(reqRefused, PATIENT_P01, scopeResearchExport, fee, reqExpiry);
        settlement.fundResearchRequest(reqExpired, PATIENT_P01, scopeResearchExport, fee, reqExpiry);
        vm.stopPrank();
        assertEq(settlement.creditBalances(RESEARCHER), 250);

        // A Treatment grant + release cannot settle a Research request.
        bytes32 treatmentGrantId = keccak256("CareConsent:Grant:e2e:treatment-not-research");
        vm.prank(PATIENT_P01);
        consent.grantAccess(
            treatmentGrantId, CLINICIAN_A, IConsentManager.Purpose.Treatment, scopeResearchExport, reqExpiry
        );

        bytes32 treatmentReleaseId = keccak256("CareConsent:Release:e2e:trt-release");
        vm.prank(GATEWAY);
        consent.recordRelease(
            treatmentReleaseId,
            treatmentGrantId,
            CLINICIAN_A,
            IConsentManager.Purpose.Treatment,
            scopeResearchExport,
            receiptTreatment1
        );

        vm.expectRevert(
            abi.encodeWithSelector(
                IResearchSettlement.NotResearchPurpose.selector, treatmentGrantId, IConsentManager.Purpose.Treatment
            )
        );
        vm.prank(GATEWAY);
        settlement.settleResearch(reqApproved, treatmentReleaseId);
        assertEq(settlement.creditBalances(PATIENT_P01), 0);

        // Patient signs separate Purpose.Research grant; gateway anchors release and settles once.
        bytes32 researchGrantId = keccak256("CareConsent:Grant:e2e:research-grant");
        vm.prank(PATIENT_P01);
        consent.grantAccess(
            researchGrantId, RESEARCHER, IConsentManager.Purpose.Research, scopeResearchExport, reqExpiry
        );

        bytes32 researchReleaseId = keccak256("CareConsent:Release:e2e:res-release");
        vm.prank(GATEWAY);
        consent.recordRelease(
            researchReleaseId,
            researchGrantId,
            RESEARCHER,
            IConsentManager.Purpose.Research,
            scopeResearchExport,
            receiptResearch1
        );

        vm.prank(GATEWAY);
        settlement.settleResearch(reqApproved, researchReleaseId);
        assertEq(settlement.creditBalances(PATIENT_P01), fee);
        assertTrue(settlement.isReleaseSettled(researchReleaseId));

        // Duplicate settlement attempt must revert with zero additional credit transfer.
        vm.expectRevert(abi.encodeWithSelector(IResearchSettlement.ReleaseAlreadySettled.selector, researchReleaseId));
        vm.prank(GATEWAY);
        settlement.settleResearch(reqApproved, researchReleaseId);
        assertEq(settlement.creditBalances(PATIENT_P01), fee);

        // Refused request refunds researcher immediately (250 -> 500).
        vm.prank(PATIENT_P01);
        settlement.refuseResearchRequest(reqRefused);
        assertEq(settlement.creditBalances(RESEARCHER), 500);

        // Expired request refunds researcher after expiry (500 -> 750).
        vm.warp(reqExpiry);
        settlement.refundExpiredRequest(reqExpired);
        assertEq(settlement.creditBalances(RESEARCHER), 750);
    }

    // -------------------------------------------------------------------------
    // Test 5: Privacy Invariant & Historical Audit Integrity Across All Contracts
    // -------------------------------------------------------------------------

    function test_E2E_PrivacyBoundaryAcrossAllThreeContracts() public {
        _registerP01Records();

        bytes32 grantId = keccak256("CareConsent:Grant:e2e:privacy-check");
        bytes32 releaseId = keccak256("CareConsent:Release:e2e:privacy-release");
        bytes32 reqId = keccak256("CareConsent:ResearchRequest:e2e:privacy-req");
        uint64 expiry = INITIAL_TIME + SEVEN_DAYS;

        vm.prank(RESEARCHER);
        settlement.fundResearchRequest(reqId, PATIENT_P01, scopeResearchExport, 100, expiry);

        vm.prank(PATIENT_P01);
        consent.grantAccess(grantId, RESEARCHER, IConsentManager.Purpose.Research, scopeResearchExport, expiry);

        vm.prank(GATEWAY);
        consent.recordRelease(
            releaseId, grantId, RESEARCHER, IConsentManager.Purpose.Research, scopeResearchExport, receiptResearch1
        );

        vm.prank(GATEWAY);
        settlement.settleResearch(reqId, releaseId);

        // Retiring a version and revoking a grant afterwards preserve all historical commitments.
        vm.startPrank(PATIENT_P01);
        registry.retireVersion(versionC01);
        consent.revokeGrant(grantId);
        vm.stopPrank();

        IRecordRegistry.RecordVersion memory retiredVersion = registry.getVersion(versionC01);
        assertTrue(retiredVersion.retired);
        assertEq(retiredVersion.ciphertextDigest, digestC01);

        IConsentManager.ConsentGrant memory revokedGrant = consent.getGrant(grantId);
        assertTrue(revokedGrant.revoked);
        assertEq(revokedGrant.scopeCommitment, scopeResearchExport);

        IResearchSettlement.SettlementRecord memory settled = settlement.getSettlement(releaseId);
        assertTrue(settled.settled);
        assertEq(settled.fee, 100);
        assertEq(settled.patient, PATIENT_P01);
        assertEq(settled.researcher, RESEARCHER);
    }
}
