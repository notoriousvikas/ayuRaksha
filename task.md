# AyuRaksha --- Project Tasks & Development Roadmap

This document outlines the proposed work required to plan, design,
build, validate, and deploy AyuRaksha. Tasks are organised from the
initial project stage. Checkboxes represent planned work and should only
be marked after the corresponding task has been completed and reviewed.

## 1. Project Planning

-   [ ] Finalise the problem statement and target users.
-   [ ] Define the scope and priorities for the first release.
-   [ ] Document patient, doctor, and administrator workflows.
-   [ ] Define functional and non-functional requirements.
-   [ ] Identify privacy, security, and clinical-safety requirements.
-   [ ] Prepare user stories and acceptance criteria.
-   [ ] Define the data flow between the web application, backend,
    database, and AI service.

## 2. UI/UX and Product Design

-   [ ] Create the application information architecture.
-   [ ] Design a consistent and accessible visual system.
-   [ ] Design patient registration and login screens.
-   [ ] Design the patient dashboard.
-   [ ] Design the doctor dashboard.
-   [ ] Design the administrator dashboard.
-   [ ] Design medical record and report-upload screens.
-   [ ] Design the emergency QR profile flow.
-   [ ] Design scan-analysis and report-review screens.
-   [ ] Design the health assistant interface.
-   [ ] Design patient--doctor communication screens.
-   [ ] Design appointment and triage workflows.
-   [ ] Design the community health awareness map.
-   [ ] Review mobile responsiveness and accessibility.

## 3. Application Foundation

-   [ ] Decide the final repository and service structure.
-   [ ] Set up the frontend application.
-   [ ] Set up the Node.js and Express backend.
-   [ ] Set up the MongoDB database and connection configuration.
-   [ ] Set up the Python and FastAPI AI service.
-   [ ] Configure environment variables for local development.
-   [ ] Define API response formats and error-handling conventions.
-   [ ] Establish input validation and request-size limits.
-   [ ] Add application logging and basic monitoring.
-   [ ] Create development and testing environments.

## 4. Authentication and Access Control

-   [ ] Define patient, doctor, and administrator roles.
-   [ ] Design user and role data models.
-   [ ] Implement registration and login flows.
-   [ ] Implement secure password handling.
-   [ ] Implement token-based authentication.
-   [ ] Add role-based authorisation to protected routes.
-   [ ] Design doctor verification and approval workflows.
-   [ ] Define session expiry and token renewal behaviour.
-   [ ] Add account recovery and security-related flows.
-   [ ] Test unauthorised and cross-role access scenarios.

## 5. Patient Health Profile and Medical Records

-   [ ] Design the patient health-profile schema.
-   [ ] Define the medical-record and document metadata schema.
-   [ ] Build profile creation and editing workflows.
-   [ ] Build medical document upload and retrieval workflows.
-   [ ] Support the required document and image formats.
-   [ ] Validate file type, size, and upload permissions.
-   [ ] Define secure file-storage and access policies.
-   [ ] Organise records by type and date.
-   [ ] Add record-sharing and consent controls.
-   [ ] Test access boundaries between different patients.

## 6. Emergency QR Health Profile

-   [ ] Define the minimum emergency information to be shared.
-   [ ] Design QR generation and verification flows.
-   [ ] Link QR codes to controlled emergency-profile access.
-   [ ] Implement expiry, revocation, or regeneration rules where
    appropriate.
-   [ ] Add consent and access-control checks.
-   [ ] Design the emergency information view for mobile devices.
-   [ ] Prevent QR access from exposing unrelated medical records.
-   [ ] Test invalid, expired, revoked, and unauthorised QR access.

## 7. Doctor Portal

-   [ ] Define doctor profile and verification data.
-   [ ] Build doctor onboarding workflows.
-   [ ] Design authorised patient-list views.
-   [ ] Build patient-record review screens.
-   [ ] Provide access to relevant medical documents.
-   [ ] Add doctor notes and consultation-history workflows.
-   [ ] Add scan-analysis review and feedback workflows.
-   [ ] Define doctor permissions for patient data.
-   [ ] Test doctor access and patient-data isolation.

## 8. AI-Assisted Medical Scan Analysis

-   [ ] Select the supported scan types for the initial scope.
-   [ ] Define accepted file formats and image-quality requirements.
-   [ ] Design the scan-upload and processing workflow.
-   [ ] Set up the AI inference service using FastAPI.
-   [ ] Evaluate suitable medical-imaging models, including MAIRA-2
    where appropriate.
-   [ ] Define preprocessing and model-input requirements.
-   [ ] Design a structured output format for preliminary observations.
-   [ ] Add processing status and failure handling.
-   [ ] Connect the AI service to the backend.
-   [ ] Store analysis metadata and link results to the relevant record.
-   [ ] Build a doctor-facing review workflow.
-   [ ] Evaluate model outputs for limitations, reliability, and bias.
-   [ ] Clearly label AI output as assistive and non-diagnostic.
-   [ ] Test invalid inputs, service failures, and unsupported scans.

## 9. Health Guidance Assistant

-   [ ] Define the assistant's scope and safety boundaries.
-   [ ] Design symptom-intake and conversation flows.
-   [ ] Connect the selected language-model service.
-   [ ] Prepare safe system instructions and response guidelines.
-   [ ] Add emergency escalation guidance for warning signs.
-   [ ] Avoid presenting generated responses as medical diagnoses.
-   [ ] Add appropriate professional-consultation recommendations.
-   [ ] Evaluate response quality and unsafe-response scenarios.
-   [ ] Plan multilingual support.
-   [ ] Explore voice input and voice responses through a suitable
    provider.

## 10. Patient--Doctor Communication

-   [ ] Define conversation and message data models.
-   [ ] Design patient--doctor conversation access rules.
-   [ ] Select a suitable real-time or near-real-time communication
    approach.
-   [ ] Build message creation and retrieval workflows.
-   [ ] Add message timestamps and delivery/read states where required.
-   [ ] Restrict conversations to authorised participants.
-   [ ] Define retention and deletion policies.
-   [ ] Test privacy and communication reliability.

## 11. Appointment and Triage Support

-   [ ] Define appointment request and status workflows.
-   [ ] Design doctor availability and scheduling data.
-   [ ] Build appointment creation and management APIs.
-   [ ] Add appointment status and cancellation workflows.
-   [ ] Define transparent triage rules with clinical input.
-   [ ] Design priority indicators for cases requiring timely review.
-   [ ] Ensure automated prioritisation does not replace clinical
    judgement.
-   [ ] Add reminders and notification requirements.
-   [ ] Test scheduling conflicts and invalid appointment requests.

## 12. Community Health Awareness --- Hotspot Alerts

-   [ ] Define the purpose and permitted use of community-level health
    signals.
-   [ ] Decide which aggregated data can be used.
-   [ ] Define minimum aggregation thresholds to reduce
    re-identification risk.
-   [ ] Avoid storing or displaying exact patient locations in public
    views.
-   [ ] Design area-level aggregation logic.
-   [ ] Define rules for identifying unusual trends.
-   [ ] Design map markers and alert categories.
-   [ ] Add appropriate time windows and data-quality checks.
-   [ ] Provide context that alerts are informational, not confirmed
    outbreak declarations.
-   [ ] Review privacy and public-health implications before release.

## 13. Administrator Portal

-   [ ] Define administrator permissions and responsibilities.
-   [ ] Design user and doctor-management screens.
-   [ ] Add doctor verification workflows.
-   [ ] Design platform-level activity and status views.
-   [ ] Define processes for handling reports and access issues.
-   [ ] Add audit-log review capabilities.
-   [ ] Restrict administrative access to authorised personnel.
-   [ ] Test administrative actions and permission boundaries.

## 14. Notifications and Integrations

-   [ ] Identify required notification events.
-   [ ] Select suitable email, SMS, or push-notification providers.
-   [ ] Design notification templates.
-   [ ] Add delivery status and failure handling.
-   [ ] Define user notification preferences.
-   [ ] Evaluate integrations with hospitals, diagnostic centres, and
    laboratories.
-   [ ] Research recognised digital health infrastructure and
    integration requirements.
-   [ ] Document external-service dependencies and fallback behaviour.

## 15. Security, Privacy, and Compliance Readiness

-   [ ] Create a data classification and access-control policy.
-   [ ] Review authentication and authorisation across all APIs.
-   [ ] Define encryption requirements for data in transit and at rest.
-   [ ] Secure file uploads and document access.
-   [ ] Add audit logging for sensitive operations.
-   [ ] Define consent, retention, correction, and deletion workflows.
-   [ ] Review QR-based access for abuse and information leakage.
-   [ ] Add rate limiting and abuse protection.
-   [ ] Review dependency and secret-management practices.
-   [ ] Assess applicable healthcare, privacy, and data-protection
    requirements.
-   [ ] Document incident response and backup/recovery procedures.

## 16. Testing and Quality Assurance

-   [ ] Add unit tests for core backend services.
-   [ ] Add API integration tests.
-   [ ] Add frontend component and workflow tests.
-   [ ] Test role-based access control.
-   [ ] Test patient-data isolation.
-   [ ] Test QR generation, verification, expiry, and revocation.
-   [ ] Test document upload and retrieval.
-   [ ] Test AI-service timeouts and failure handling.
-   [ ] Test assistant safety scenarios.
-   [ ] Test appointment conflicts and edge cases.
-   [ ] Test hotspot aggregation and privacy safeguards.
-   [ ] Test responsive layouts and accessibility.
-   [ ] Perform end-to-end testing of major user journeys.
-   [ ] Fix critical issues before release.

## 17. Deployment and Documentation

-   [ ] Select hosting for the frontend, backend, database, and AI
    service.
-   [ ] Configure production environment variables and secrets.
-   [ ] Configure secure database access and backups.
-   [ ] Configure domain, HTTPS, and CORS policies.
-   [ ] Set up application and AI-service health checks.
-   [ ] Configure logs and error monitoring.
-   [ ] Document local development setup.
-   [ ] Document API endpoints and authentication requirements.
-   [ ] Document AI-service setup and model limitations.
-   [ ] Prepare deployment and recovery instructions.
-   [ ] Conduct a final security and functionality review.

## 18. Suggested Development Phases

  -----------------------------------------------------------------------
  Phase                   Focus                   Expected outcome
  ----------------------- ----------------------- -----------------------
  Phase 1                 Planning and design     Requirements, user
                                                  flows, architecture,
                                                  and UI plan

  Phase 2                 Core platform           Application foundation,
                                                  authentication, roles,
                                                  and profiles

  Phase 3                 Healthcare workflows    Medical records, QR
                                                  emergency profile, and
                                                  doctor portal

  Phase 4                 AI capabilities         Scan-analysis service
                                                  and health guidance
                                                  assistant

  Phase 5                 Connected care          Communication,
                                                  appointments, and
                                                  triage support

  Phase 6                 Community awareness     Aggregated health
                                                  trends and hotspot
                                                  visualisation

  Phase 7                 Readiness               Security review,
                                                  testing, deployment,
                                                  and documentation
  -----------------------------------------------------------------------

## 19. Release Readiness Checklist

-   [ ] Core patient, doctor, and admin workflows have been reviewed.
-   [ ] Protected patient information is accessible only to authorised
    users.
-   [ ] QR access follows the defined consent and security rules.
-   [ ] AI outputs are clearly labelled and professionally reviewable.
-   [ ] Health guidance includes appropriate safety boundaries.
-   [ ] Community visualisations protect individual privacy.
-   [ ] Critical workflows have passed end-to-end testing.
-   [ ] Production configuration and operational documentation are
    ready.

------------------------------------------------------------------------

**Guiding principle:** Build AyuRaksha as a connected, privacy-conscious
healthcare ecosystem in which technology supports patients and
healthcare professionals without replacing clinical judgement.
