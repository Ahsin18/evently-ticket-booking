# Phase 1: Architecture Planning, Troubleshooting & Code Review (Claude)

## Context
Used at the start of the project to break down the assessment specification, select and justify the tech stack, plan modular development, troubleshoot local Python/pytest setup, and conduct a pre-submission audit of the GitHub repository (`https://github.com/Ahsin18/evently-ticket-booking`).

---

### Prompt 1: Assessment Requirements & Development Roadmap
> [Attached: Full Internship Assessment Specification]
> Analyze the attached assessment requirements and identify all mandatory functional and non-functional features that must be working for submission. Based on those requirements, create a structured implementation plan and explain the architectural reasoning behind key design choices.

### Prompt 2: Tech Stack Selection & Justification
> Recommend the most suitable full-stack architecture (backend framework, ORM/database, authentication mechanism, and frontend stack) for delivering this Event Ticket Booking System reliably within a tight deadline, tailored to my technical background [Attached: Resume PDF].

### Prompt 3: Feature Breakdown & Modular Development Strategy
> List all required user and administrator features for the application, and advise on whether to build the system incrementally in small vertical modules (authentication, event management, booking workflow, and automated tests) versus generating the UI and backend separately.

### Prompt 4: Comprehensive Backend Implementation Specification
> Provide a structured technical prompt specifying all required backend endpoints, validation rules, role-based access controls, database models, and edge cases needed to implement the Event Ticket Booking System cleanly.

### Prompt 5: Local Python Virtual Environment & `pytest` Troubleshooting
> [Attached: PowerShell terminal output & `test_auth.py`]
> Diagnose why `pytest` is not recognized in PowerShell and why the virtual environment (`venv`) was not initialized properly, and provide the exact commands to configure the environment and run authentication tests.

### Prompt 6: Complete Starter Foundation Specification
> Outline the complete file structure and core module responsibilities for a working starter project (without packaging it as a ZIP archive) so each file can be inspected, tested, and enhanced iteratively.

### Prompt 7: Pre-Submission Repository Audit & Improvement Checklist
> [Shared Repository: `https://github.com/Ahsin18/evently-ticket-booking`]
> Review the live repository against the assessment criteria and identify any remaining security vulnerabilities, concurrency race conditions, database integrity issues, testing gaps, or documentation improvements needed before final submission.
