#

#

#

# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

## Green Garden Agricultural Co. Internal Business Operations & Landscaping Management System

**Version:** 1.0

**Date:** July 13, 2026

**Prepared By:  
**Raiyan Bin Rais

ID: 2432008

Department of Computer Science & Engineering

Independent University, Bangladesh (IUB)

# Table of Contents

[1\. Introduction 4](#_Toc234784462)

[1.1 Purpose 4](#_Toc234784463)

[1.2 Scope 4](#_Toc234784464)

[1.3 Definitions, Acronyms and Abbreviations 5](#_Toc234784465)

[1.4 References 5](#_Toc234784466)

[1.5 Overview 5](#_Toc234784467)

[2\. Overall Description 7](#_Toc234784468)

[2.1 Product Perspective 7](#_Toc234784469)

[2.2 Product Functions 7](#_Toc234784470)

[2.3 User Characteristics 7](#_Toc234784471)

[2.4 Constraints 7](#_Toc234784472)

[2.5 Assumptions and Dependencies 8](#_Toc234784473)

[2.6 Operational Workflow 8](#_Toc234784474)

[3\. Specific Requirements 9](#_Toc234784475)

[3.1 External Interface Requirements 9](#_Toc234784476)

[3.1.1 User Interfaces 9](#_Toc234784477)

[3.1.2 Hardware Interfaces 9](#_Toc234784478)

[3.1.3 Software Interfaces 9](#_Toc234784479)

[3.1.4 Communication Interfaces 9](#_Toc234784480)

[3.2 Functional Requirements 9](#_Toc234784481)

[3.2.1 Authentication 9](#_Toc234784482)

[3.2.2 Inquiry Management 10](#_Toc234784483)

[3.2.3 Quotation Creator 11](#_Toc234784484)

[3.2.4 Project Management 13](#_Toc234784485)

[3.2.5 Client Purchase Order Management 14](#_Toc234784486)

[3.2.6 Procurement Management 14](#_Toc234784487)

[3.2.7 Supplier Management 15](#_Toc234784488)

[3.2.8 Inventory Management 16](#_Toc234784489)

[3.2.9 Labour Assignment 16](#_Toc234784490)

[3.2.10 Invoice / Billing Generator 17](#_Toc234784491)

[3.2.11 Mushak 6.3 Generator 18](#_Toc234784492)

[3.3 Performance Requirements 19](#_Toc234784493)

[3.4 Logical Database Requirements 19](#_Toc234784494)

[3.5 Software System Attributes 20](#_Toc234784495)

[3.5.1 Reliability 20](#_Toc234784496)

[3.5.2 Availability 20](#_Toc234784497)

[3.5.3 Security 20](#_Toc234784498)

[3.5.4 Maintainability 20](#_Toc234784499)

[3.5.5 Portability 20](#_Toc234784500)

[3.5.6 Usability 20](#_Toc234784501)

[3.6 Other Requirements 21](#_Toc234784502)

[3.6.1 Legal Requirements 21](#_Toc234784503)

[3.6.2 Backup and Recovery 21](#_Toc234784504)

[3.6.3 Future Enhancements 21](#_Toc234784505)

[3.7 MoSCoW Prioritization Summary 22](#_Toc234784506)

[3.7.1 Must Haves 22](#_Toc234784507)

[3.7.2 Should Haves 23](#_Toc234784508)

[3.7.3 Could Haves 24](#_Toc234784509)

[Appendix A 25](#_Toc234784510)

[Requirement Elicitation Summary 25](#_Toc234784511)

[A.1 Purpose 25](#_Toc234784512)

[A.2 Elicitation Methods 25](#_Toc234784513)

[A.3 Stakeholders 25](#_Toc234784514)

[A.4 Key Findings 25](#_Toc234784515)

[A.5 Scope Validation 25](#_Toc234784516)

[Appendix B 27](#_Toc234784517)

[Glossary 27](#_Toc234784518)

[Appendix C 28](#_Toc234784519)

[Future Enhancements 28](#_Toc234784520)

# 1\. Introduction

## 1.1 Purpose

This Software Requirements Specification (SRS) defines the functional and non-functional requirements of the Green Garden Agricultural Co. Internal Business Operations & Landscaping Management System. The document follows the guidelines of IEEE Std 830-1998 and serves as the primary reference for the analysis, design, implementation, and evaluation of the proposed software system.

Green Garden Agricultural Co. currently operates without a shared system of record. Project status, material availability, procurement history, and outstanding client payments exist only in the memory of the company's Proprietor and CEO, or require a phone call or personal site visit to confirm. In addition, client-facing documents that follow fixed, repeatable formats, including quotations, monthly and milestone invoices, and government VAT chalans, are produced manually from scratch for every transaction, consuming significant time and introducing avoidable errors.

The purpose of this system is to address both problems: to centralize operational data as a single source of truth, and to automate the generation of the company's standard documents. The system is developed as a responsive web application with Progressive Web Application (PWA) support, intended for use by a single authenticated user, the Proprietor/CEO.

## 1.2 Scope

Green Garden Agricultural Co. is a Bangladeshi landscaping and agricultural services company providing landscaping, garden design, garden maintenance, plant rental, consultancy, and import of plants, seeds, and gardening equipment. At present, most operational activities are performed manually using memory, phone calls, printed documents, Microsoft Word, Microsoft Excel, and Microsoft Paint.

The system will manage the operational lifecycle beginning from client Inquiry, through Site Visits and Quotation preparation, conversion into a Project upon client acceptance, Procurement and Inventory management, Labour assignment, and Invoice/Billing generation, including recurring monthly billing for rental and maintenance contracts and government VAT chalan (Mushak 6.3) generation.

The following are explicitly within scope for this release:

- Authentication for a single system user
- Inquiry and Site Visit records
- Quotation Creator with fixed templates and versioning
- Project Management, including milestone-based and recurring billing configuration
- Client Purchase Order records
- Procurement and Supplier Purchase Order tracking
- Supplier records (data only, no supplier login)
- Inventory stock and transaction history
- Labour assignment records (data only, no worker login)
- Invoice/Billing Generator for milestone and recurring invoices, with payment tracking
- Mushak 6.3 VAT Chalan Generator

The following are explicitly out of scope for this release and are addressed in Section 3.6.3, Future Enhancements:

- Multi-user accounts, roles, and permissions
- Site Supervisor or Supplier login accounts
- A client-facing portal or communication channel
- General document repository, in-app notifications, and reporting/analytics dashboards
- Automated recognition of botanical or architectural terms from uploaded BOQs
- Integration with third-party accounting software or the company's public e-commerce website

## 1.3 Definitions, Acronyms and Abbreviations

| **Term**   | **Description**                                                                               |
| ---------- | --------------------------------------------------------------------------------------------- |
| SRS        | Software Requirements Specification                                                           |
| PWA        | Progressive Web Application                                                                   |
| BOQ        | Bill of Quantities describing project requirements                                            |
| Inquiry    | A recorded client contact that may or may not proceed to a Quotation and Project              |
| Quotation  | A priced proposal document sent to a client, may exist in multiple versions                   |
| CPO        | Client Purchase Order; authorization issued by a client to proceed with a Project             |
| SPO        | Supplier Purchase Order; order placed by the company with a supplier                          |
| Milestone  | A defined portion of a Project's total value billed upon reaching an agreed stage             |
| Mushak 6.3 | A Bangladesh National Board of Revenue VAT chalan (receipt) form                              |
| MoSCoW     | Must have, Should have, Could have, Won't have; a requirement prioritization technique        |
| SMART      | Specific, Measurable, Achievable, Relevant, Time-bound                                        |
| CEO        | Chief Executive Officer; the Proprietor of Green Garden Agricultural Co. and sole system user |

## 1.4 References

- IEEE Std 830-1998, IEEE Recommended Practice for Software Requirements Specifications
- Green Garden Agricultural Co. internal business records, sample quotations, invoices, and Mushak 6.3 forms
- High-fidelity design prototype, Green Garden Agricultural Co. Management System (Figma/Visily)

## 1.5 Overview

The remainder of this document is organized as follows. Section 2 provides an overall description of the product, including its perspective, functions, user characteristics, constraints, and operational workflow. Section 3 specifies the detailed functional and non-functional requirements, including external interfaces, functional requirements grouped by module, performance requirements, database requirements, system attributes, and a consolidated MoSCoW prioritization summary. Appendices provide a summary of the requirement elicitation process, a glossary, and a list of features deferred to future releases.

# 2\. Overall Description

## 2.1 Product Perspective

The system is a new, standalone software product. It is not a modification of an existing system and does not integrate with the company's public e-commerce website or any external accounting platform. It replaces a set of manual practices: memory-based tracking, phone-based status checks, and document creation in Microsoft Word, Excel, and Paint.

The application is developed as a responsive web application with Progressive Web Application (PWA) support, allowing installation on mobile devices while remaining fully usable on desktop computers, reflecting that the CEO uses both desktop and mobile devices depending on location and task.

The system is designed for a single authenticated user. This decision reflects the company's actual operating structure: project management, procurement, and accounts are all currently performed by the CEO personally, with no office administrative staff. The data model reserves a role attribute to allow a second user to be added in a future release without a schema redesign.

## 2.2 Product Functions

- Record client Inquiries and associated Site Visits
- Generate versioned Quotations from fixed templates with automatic calculation
- Convert an accepted Quotation into a Project
- Track Project status, milestones, and linked records in a single view
- Record Client Purchase Orders
- Manage Procurement Requests and Supplier Purchase Orders
- Maintain Inventory stock levels and transaction history
- Record Labour assignments per Project
- Generate milestone and recurring Invoices with payment tracking
- Generate Mushak 6.3 VAT Chalans

## 2.3 User Characteristics

The system has a single intended user: the Proprietor/CEO of Green Garden Agricultural Co. He is comfortable using everyday business software such as Microsoft Word, Excel, and Paint, and communicates primarily in Bengali with some English, but is not a software developer and has no formal technical training. The user interface must therefore prioritize clarity, minimal steps to complete common tasks, and terminology familiar from the company's existing paper-based and Word/Excel-based processes, rather than assuming technical fluency.

## 2.4 Constraints

- The system must be delivered within a single university semester by a single student developer
- No dedicated infrastructure or IT budget is available; the system must run on standard, low-cost web hosting
- The system must function on standard modern web browsers on both desktop and mobile devices
- The Mushak 6.3 form layout is fixed by government specification and cannot be altered
- Internet connectivity at project sites may be inconsistent; the core system is not required to function fully offline in this release

## 2.5 Assumptions and Dependencies

- The user has access to an internet-enabled desktop or mobile device
- The company's quotation, invoice, and Mushak 6.3 formats remain stable for the duration of the project
- The user will personally enter data currently gathered by phone or in-person from site supervisors, suppliers, and workers
- No integration with government tax systems, banking systems, or third-party accounting software is required or assumed

## 2.6 Operational Workflow

The system supports the company's actual business workflow, established through discussion with the CEO, rather than an idealized or generic process:

1. A client contacts the company by phone, email, or referral.
2. The CEO records the contact as an Inquiry and gathers requirements, either by discussion, a site visit, or a BOQ supplied by the client.
3. The CEO prepares a Quotation against the Inquiry using the Quotation Creator.
4. The client accepts, rejects, or requests reconsideration of the Quotation. Reconsideration produces a new Quotation version.
5. Upon client acceptance, the Inquiry is converted into a Project, and the client's Purchase Order is recorded.
6. Procurement Requests are raised against the Project, and Supplier Purchase Orders are placed and tracked to delivery.
7. Inventory stock increases automatically upon delivery and decreases automatically when materials are issued to the Project.
8. Labour is assigned to the Project and landscaping work is carried out.
9. Invoices are generated according to the Project's billing type: milestone-based for one-time projects, or monthly for recurring rental/maintenance contracts.
10. Payments are recorded against Invoices until the Project, or the current billing period, is fully settled.

# 3\. Specific Requirements

## 3.1 External Interface Requirements

### 3.1.1 User Interfaces

The system shall provide a responsive graphical user interface, equally suited to desktop and mobile use, for smartphones, tablets, laptops, and desktop computers. Navigation and terminology shall reflect the company's existing document and workflow vocabulary (Inquiry, Quotation, Project, Invoice, Chalan) rather than generic business software terms.

### 3.1.2 Hardware Interfaces

The system requires no specialized hardware. It shall operate on standard desktop computers, laptops, and smartphones with a modern web browser and an internet connection. A printer is optionally used by the user to physically print generated documents, but is not a system dependency.

### 3.1.3 Software Interfaces

The system shall operate on current versions of major web browsers, including Chrome, Firefox, Safari, and Edge. The system does not require integration with any external software system in this release; document export functions (Quotation, Invoice, Mushak 6.3) generate self-contained files (PDF or equivalent) requiring no external software beyond a standard document viewer.

### 3.1.4 Communication Interfaces

All communication between the client (browser) and server shall occur over HTTPS. No other communication protocols are required in this release.

## 3.2 Functional Requirements

Each functional requirement below is identified by a unique ID, stated using "shall" for mandatory behaviour, assigned a MoSCoW priority, and accompanied by a brief SMART (Specific, Measurable, Achievable, Relevant, Time-bound) justification.

### 3.2.1 Authentication

| **ID**       | **Requirement**                                                                                                       | **Priority** | **SMART Justification**                                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AUTH-001** | The system shall require the user to log in with a username/email and password before accessing any operational data. | Must         | S: single login gate.<br><br>M: pass/fail logged.<br><br>A: standard authentication library.<br><br>R: protects financial and client data.<br><br>T: enforced on every session start. |

| **AUTH-002** | The system shall terminate a session automatically after 30 minutes of inactivity.                                              | Must   | S: fixed 30-minute threshold.<br><br>M: session timestamp check.<br><br>A: standard session middleware.<br><br>R: protects unattended device access.<br><br>T: 30 minutes, enforced immediately on trigger.              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **AUTH-003** | The system shall allow the user to reset their password via a secure reset mechanism.                                           | Should | S: single reset flow.<br><br>M: reset completion tracked.<br><br>A: standard reset-token pattern.<br><br>R: prevents permanent lockout.<br><br>T: reset token expires within 1 hour.                                     |
| **AUTH-004** | The system's user data model shall include a role attribute, even though only one role (Administrator) is used in this release. | Should | S: single schema field.<br><br>M: field present or absent.<br><br>A: trivial schema addition.<br><br>R: avoids a data model rebuild if a second user is added in future.<br><br>T: implemented at initial schema design. |

### 3.2.2 Inquiry Management

| **ID**      | **Requirement**                                                                                                                                              | **Priority** | **SMART Justification**                                                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **INQ-001** | The system shall allow the user to create an Inquiry record capturing client name, contact information, and the channel of contact (phone, email, referral). | Must         | S: fixed field set.<br><br>M: record count.<br><br>A: simple form/CRUD.<br><br>R: this is the entry point the Quotation Creator depends on.<br><br>T: created at first client contact.                                       |
| **INQ-002** | The system shall allow free-text requirement notes to be attached to an Inquiry.                                                                             | Must         | S: single text field.<br><br>M: presence or absence.<br><br>A: trivial.<br><br>R: captures verbal or site-gathered requirements before a formal BOQ exists.<br><br>T: entered during or immediately after client discussion. |
| **INQ-003** | The system shall allow the user to record a Site Visit against an Inquiry, including date and visit notes.                                                   | Should       | S: date and notes fields.<br><br>M: visit count per inquiry.<br><br>A: simple sub-form.<br><br>R: supports on-site requirement gathering.<br><br>T: logged on the day of the visit.                                          |
| **INQ-004** | The system shall allow an Inquiry to hold zero or more attached Quotations.                                                                                  | Must         | S: one-to-many relation.<br><br>M: quotation count.<br><br>A: standard relational modelling.<br><br>R: an inquiry may receive multiple revised quotations.<br><br>T: relation enforced at quotation creation.                |
| **INQ-005** | The system shall allow the user to mark an Inquiry as Won, Lost, or Open.                                                                                    | Should       | S: three fixed states.<br><br>M: state field.<br><br>A: trivial enumeration.<br><br>R: gives visibility into inquiry outcomes without full CRM tracking.<br><br>T: updated when the outcome is known.                        |

### 3.2.3 Quotation Creator

| **ID**      | **Requirement**                                                                                                                                       | **Priority** | **SMART Justification**                                                                                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **QUO-001** | The system shall allow the user to create a Quotation from a fixed template, pre-filling client name and contact details from the associated Inquiry. | Must         | S: template and autofill fields defined.<br><br>M: populated fields verifiable against source.<br><br>A: standard form pre-fill.<br><br>R: eliminates manual retyping of client details, the core stated pain point.<br><br>T: populated at quotation creation. |
| **QUO-002** | The system shall allow the user to add line items to a Quotation, each with description, quantity, rate, and calculated amount.                       | Must         | S: four fixed fields, amount = quantity times rate.<br><br>M: calculation verifiable against manual math.<br><br>A: basic arithmetic logic.<br><br>R: replaces manual line-by-line calculation in Word.<br><br>T: calculated instantly on input.                |
| **QUO-003** | The system shall automatically calculate the Quotation subtotal and total from all line items.                                                        | Must         | S: sum of line item amounts.<br><br>M: verifiable against manual sum.<br><br>A: trivial aggregation.<br><br>R: removes manual totalling errors.<br><br>T: recalculated on every line item change.                                                               |
| **QUO-004** | The system shall allow the user to select from the company's predefined quotation formats.                                                            | Should       | S: fixed, enumerable template set.<br><br>M: template selection logged.<br><br>A: requires templates to be defined up front.<br><br>R: matches the real fixed formats already in use.<br><br>T: selected at quotation start.                                    |
| **QUO-005** | The system shall support quotation versioning, allowing a new version of an existing Quotation to be created while preserving prior versions.         | Must         | S: version number increments, prior data retained.<br><br>M: version count.<br><br>A: standard append-only versioning.<br><br>R: supports the real revision workflow used when a client requests reconsideration.<br><br>T: created on each revision.           |
| **QUO-006** | The system shall allow the user to export a Quotation as a formatted, printable document.                                                             | Must         | S: single export action.<br><br>M: file generated or not.<br><br>A: standard document generation.<br><br>R: this is the deliverable currently produced manually.<br><br>T: available on demand.                                                                 |

### 3.2.4 Project Management

| **ID**      | **Requirement**                                                                                                                                                                                 | **Priority** | **SMART Justification**                                                                                                                                                                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PRJ-001** | The system shall allow the user to convert an Inquiry with an accepted Quotation into a Project.                                                                                                | Must         | S: single conversion action.<br><br>M: project created and linked to source inquiry.<br><br>A: standard state transition.<br><br>R: reflects the actual business trigger point for project creation.<br><br>T: performed on client acceptance.                                |
| **PRJ-002** | The system shall require every Project to specify a Billing Type of either One-Time or Recurring.                                                                                               | Must         | S: two-value enumeration.<br><br>M: field always set.<br><br>A: trivial.<br><br>R: determines which invoice generation logic applies later.<br><br>T: set at project creation.                                                                                                |
| **PRJ-003** | The system shall allow the user to define one or more billing milestones for a One-Time project, each with a label, percentage, and status.                                                     | Must         | S: label, percentage, and status fields.<br><br>M: milestone percentages summable to 100.<br><br>A: simple repeating sub-form.<br><br>R: supports variable milestone splits rather than a single fixed pattern.<br><br>T: defined at project creation and editable afterward. |
| **PRJ-004** | The system shall pre-fill a default 50/25/25 milestone template when creating a One-Time project, which the user may edit.                                                                      | Must         | S: fixed default values.<br><br>M: default applied unless changed.<br><br>A: trivial.<br><br>R: matches the majority real-world case.<br><br>T: applied instantly at creation.                                                                                                |
| **PRJ-005** | The system shall allow the user to assign a Supervisor to a Project by selecting from a maintained list or entering a name directly, without requiring the Supervisor to hold a system account. | Should       | S: dropdown with free-text fallback.<br><br>M: presence or absence.<br><br>A: trivial.<br><br>R: supervisors are not system users; this records responsibility without requiring a login.<br><br>T: set at project creation, editable.                                        |

| **PRJ-006** | The system shall allow the user to record and update a Project's status (e.g., Planning, In Progress, Completed).                                               | Must | S: fixed status list.<br><br>M: status field.<br><br>A: trivial enumeration.<br><br>R: directly answers 'what is the status of this project' without a phone call, the core problem statement.<br><br>T: updated as work progresses.            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PRJ-007** | The system shall display, for each Project, its associated Inquiry, Quotation, Client Purchase Order, Procurement records, Inventory allocations, and Invoices. | Must | S: fixed set of linked record types.<br><br>M: all links present and navigable.<br><br>A: standard relational display.<br><br>R: this is the system-of-record value proposition at the centre of the project.<br><br>T: available at all times. |

### 3.2.5 Client Purchase Order Management

| **ID**      | **Requirement**                                                                                                                                          | **Priority** | **SMART Justification**                                                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CPO-001** | The system shall allow the user to record a Client Purchase Order against a Project, including PO number, date, and reference to the accepted Quotation. | Should       | S: three fixed fields plus link.<br><br>M: presence or absence.<br><br>A: trivial CRUD.<br><br>R: preserves a record of client authorization to proceed.<br><br>T: recorded on receipt. |
| **CPO-002** | The system shall allow the user to attach a scanned or uploaded copy of the Client Purchase Order document.                                              | Could        | S: single file upload.<br><br>M: file presence.<br><br>A: standard file upload.<br><br>R: keeps supporting documentation with the project.<br><br>T: attached on receipt.               |

### 3.2.6 Procurement Management

| **ID**      | **Requirement**                                                                                                                               | **Priority** | **SMART Justification**                                                                                                                                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PRC-001** | The system shall allow the user to create a Procurement Request against a Project, listing required materials and quantities.                 | Must         | S: material and quantity fields.<br><br>M: request count.<br><br>A: simple form.<br><br>R: procurement always originates from a project per company policy.<br><br>T: created when materials are needed.                               |
| **PRC-002** | The system shall allow the user to record a Supplier Purchase Order against a Procurement Request, including supplier, items, cost, and date. | Must         | S: fixed field set.<br><br>M: purchase order record count.<br><br>A: simple CRUD.<br><br>R: tracks what was actually ordered and from whom, without a phone call.<br><br>T: recorded at order time.                                    |
| **PRC-003** | The system shall allow the user to mark a Supplier Purchase Order as Ordered, Partially Received, or Received.                                | Must         | S: three-state enumeration.<br><br>M: state field.<br><br>A: trivial.<br><br>R: answers whether materials have arrived without a manual check.<br><br>T: updated on delivery.                                                          |
| **PRC-004** | The system shall automatically increase Inventory stock quantities when a Supplier Purchase Order is marked Received.                         | Must         | S: quantity increases by received amount.<br><br>M: stock level verifiable against the purchase order.<br><br>A: simple arithmetic trigger.<br><br>R: removes manual stock updating.<br><br>T: triggered immediately on status change. |

### 3.2.7 Supplier Management

| **ID**      | **Requirement**                                                                                                                   | **Priority** | **SMART Justification**                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SUP-001** | The system shall allow the user to maintain a list of Suppliers with name, contact information, and supplied material categories. | Should       | S: fixed field set.<br><br>M: record count.<br><br>A: trivial CRUD.<br><br>R: supports Procurement without requiring supplier login.<br><br>T: maintained as needed. |

### 3.2.8 Inventory Management

| **ID**      | **Requirement**                                                                                                                                     | **Priority** | **SMART Justification**                                                                                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **INV-001** | The system shall maintain a current stock quantity for each inventory item.                                                                         | Must         | S: single numeric field per item.<br><br>M: quantity verifiable by physical count.<br><br>A: trivial.<br><br>R: answers what stock is available without a site visit.<br><br>T: always current.                           |
| **INV-002** | The system shall record a complete transaction history for each inventory item, including additions and deductions with date, quantity, and reason. | Must         | S: append-only log, four fields.<br><br>M: log entry count.<br><br>A: standard ledger pattern.<br><br>R: provides traceability the current memory-based system lacks.<br><br>T: recorded at the time of each transaction. |
| **INV-003** | The system shall automatically decrease inventory stock when materials are issued to a Project.                                                     | Must         | S: quantity decreases by issued amount.<br><br>M: verifiable against the issue record.<br><br>A: simple arithmetic trigger.<br><br>R: removes manual stock deduction.<br><br>T: triggered at the time of issue.           |
| **INV-004** | The system shall allow the user to perform a manual stock adjustment with a required reason field.                                                  | Should       | S: single adjustment action plus reason.<br><br>M: adjustment logged.<br><br>A: trivial.<br><br>R: accounts for real-world discrepancies such as loss or damage.<br><br>T: available on demand.                           |

### 3.2.9 Labour Assignment

| **ID**      | **Requirement**                                                                                                                                                               | **Priority** | **SMART Justification**                                                                                                                                                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **LAB-001** | The system shall allow the user to record labour assigned to a Project, including worker name or type and number of workers, as a data record not requiring a system account. | Should       | S: name/type and count fields.<br><br>M: record presence.<br><br>A: trivial CRUD.<br><br>R: day labourers are hired and paid manually per company policy; this need only be a record, not an account.<br><br>T: recorded at assignment. |

### 3.2.10 Invoice / Billing Generator

| **ID**       | **Requirement**                                                                                                                                                                  | **Priority** | **SMART Justification**                                                                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **INVC-001** | For a One-Time Project, the system shall allow the user to generate a milestone invoice by selecting a defined milestone, pre-filling the client, project, and milestone amount. | Must         | S: selection and autofill defined.<br><br>M: fields verifiable against project data.<br><br>A: standard form pre-fill.<br><br>R: replaces manual milestone invoice retyping.<br><br>T: generated when a milestone is reached.                |
| **INVC-002** | For a Recurring Project, the system shall allow the user to generate a monthly invoice pre-filled with the contracted monthly rate and billing period.                           | Must         | S: rate and period fields.<br><br>M: fields verifiable against project data.<br><br>A: standard form pre-fill.<br><br>R: replaces manual monthly bill retyping.<br><br>T: generated monthly, on demand.                                      |
| **INVC-003** | The system shall allow the user to add ad hoc line items, such as extra cost or damage cost, to a Recurring invoice before generation.                                           | Must         | S: description and amount fields, repeatable.<br><br>M: line item count.<br><br>A: trivial.<br><br>R: matches real, stated billing exceptions.<br><br>T: added at generation time.                                                           |
| **INVC-004** | The system shall automatically calculate the invoice total from the base amount and any ad hoc line items.                                                                       | Must         | S: sum of amounts.<br><br>M: verifiable against manual sum.<br><br>A: trivial.<br><br>R: removes manual totalling.<br><br>T: recalculated on any change.                                                                                     |
| **INVC-005** | The system shall allow the user to export a generated Invoice as a formatted, printable document.                                                                                | Must         | S: single export action.<br><br>M: file generated or not.<br><br>A: standard document generation.<br><br>R: this is the actual deliverable submitted to clients.<br><br>T: available on demand.                                              |
| **INVC-006** | The system shall allow the user to record a Payment against an Invoice, including amount and date, and shall track the invoice as Unpaid, Partially Paid, or Paid.               | Must         | S: amount and date fields, three-state status.<br><br>M: paid amount compared to invoice total.<br><br>A: trivial arithmetic comparison.<br><br>R: answers what is outstanding without a manual check.<br><br>T: updated at payment receipt. |

### 3.2.11 Mushak 6.3 Generator

| **ID**      | **Requirement**                                                                                                                                                                       | **Priority** | **SMART Justification**                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MSK-001** | The system shall allow the user to generate a Mushak 6.3 VAT Chalan by entering the required field values, including date, amount, client, and description, into a fixed form layout. | Should       | S: fixed field set matching the government form.<br><br>M: fields verifiable against form output.<br><br>A: text overlay on a stored form template.<br><br>R: replaces manual editing of the scanned form in an image editor.<br><br>T: generated per transaction, on demand. |
| **MSK-002** | The system shall export the completed Mushak 6.3 as a document matching the official form layout.                                                                                     | Should       | S: single export action, fixed layout.<br><br>M: output visually verifiable against the original form.<br><br>A: image or PDF overlay technique.<br><br>R: this is the actual submission-ready deliverable needed.<br><br>T: available on demand.                             |

## 3.3 Performance Requirements

| **ID**   | **Requirement**                                                                                                                          | **Priority** |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| PERF-001 | The system shall load any primary screen (Dashboard, Project List, Inventory) within 3 seconds on a standard broadband or 4G connection. | Should       |
| PERF-002 | The system shall complete document generation (Quotation, Invoice, Mushak 6.3) within 5 seconds of the export action.                    | Should       |
| PERF-003 | The system shall support at least 3-4 concurrently active Projects without degradation, consistent with current company operations.      | Must         |
| PERF-004 | Automatic calculations (totals, inventory adjustments) shall reflect on screen within 1 second of the triggering input.                  | Should       |

## 3.4 Logical Database Requirements

The system's data model centers on the Inquiry-to-Project lifecycle described in Section 2.6. The principal entities and relationships are as follows:

- User: a single Administrator account (this release); includes a role attribute for future extension.
- Inquiry: client contact and requirement details; holds zero or more Site Visits and zero or more Quotations; converts to at most one Project.
- SiteVisit: linked to one Inquiry; date and notes.
- Quotation: linked to one Inquiry; supports multiple versions; holds one or more Line Items; has a status (Draft, Sent, Accepted, Rejected).
- QuotationLineItem: linked to one Quotation version; description, quantity, rate, amount.
- Project: created from an accepted Quotation; has a Billing Type (One-Time or Recurring); linked to one Client Purchase Order, one or more Milestones (if One-Time), one or more Procurement Requests, Labour Assignments, and Invoices.
- Milestone: linked to one Project; label, percentage, status (Pending, Invoiced, Paid).
- ClientPurchaseOrder: linked to one Project; PO number, date, optional attached file.
- ProcurementRequest: linked to one Project; holds one or more Supplier Purchase Orders.
- SupplierPurchaseOrder: linked to one Procurement Request and one Supplier; items, cost, status (Ordered, Partially Received, Received).
- Supplier: name, contact information, supplied categories; data entity only, no login.
- InventoryItem: current stock quantity; holds one or more Inventory Transactions.
- InventoryTransaction: linked to one Inventory Item; type (addition/deduction), quantity, date, reason.
- LabourAssignment: linked to one Project; worker name/type, count; data entity only, no login.
- Invoice: linked to one Project; type (Milestone or Recurring); linked to a Milestone (if applicable) or a billing period (if Recurring); holds zero or more ad hoc Line Items; status (Unpaid, Partially Paid, Paid).
- InvoiceLineItem: linked to one Invoice; description, amount (used for ad hoc charges on Recurring invoices).
- Payment: linked to one Invoice; amount, date.
- MushakChalan: standalone record; date, amount, client, description; not required to link to a Project.

All monetary values shall be stored with currency in Bangladeshi Taka (BDT). All date fields shall be stored in a consistent, unambiguous format (ISO 8601) internally, formatted for local display (DD/MM/YYYY) in the user interface.

## 3.5 Software System Attributes

### 3.5.1 Reliability

The system shall not lose recorded data due to normal application errors. All financial calculations (totals, milestone amounts, payment balances) shall be internally consistent and auditable against the underlying line items and transactions.

### 3.5.2 Availability

The system shall be available for use whenever the user has an internet connection. Scheduled maintenance, if required, should occur outside typical working hours.

### 3.5.3 Security

Access to the system shall require authentication as specified in Section 3.2.1. All client, financial, and supplier data shall be considered confidential and shall not be exposed to unauthorized parties. Passwords shall be stored using a secure, industry-standard hashing method, never in plain text.

### 3.5.4 Maintainability

The system shall be structured using modular, documented code to allow a single developer to extend or modify individual modules (e.g., adding a second user role) without requiring a full system rewrite.

### 3.5.5 Portability

The system shall function correctly across current versions of major desktop and mobile web browsers, and shall be installable as a Progressive Web Application on compatible mobile devices, without requiring platform-specific native application versions.

### 3.5.6 Usability

| **ID**  | **Requirement**                                                                                                                       | **Priority** |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| USA-001 | The system shall use terminology consistent with the company's existing documents and workflow (Inquiry, Quotation, Project, Chalan). | Must         |
| USA-002 | The system shall minimize the number of steps required to complete common operational tasks, particularly document generation.        | High         |
| USA-003 | The system shall provide meaningful error messages when invalid input is detected.                                                    | High         |
| USA-004 | The system shall provide confirmation messages after successful completion of important operations.                                   | Medium       |
| USA-005 | The system shall support touch-based interaction on mobile devices.                                                                   | High         |

## 3.6 Other Requirements

### 3.6.1 Legal Requirements

The system shall comply with applicable organizational policies regarding confidentiality and the handling of operational records. The software shall not expose confidential client, supplier, financial, or employee information to unauthorized users. The Mushak 6.3 output shall conform to the layout prescribed by the Bangladesh National Board of Revenue.

### 3.6.2 Backup and Recovery

| **ID** | **Requirement**                                                       | **Priority** |
| ------ | --------------------------------------------------------------------- | ------------ |
| BR-001 | The system shall support periodic database backup.                    | High         |
| BR-002 | The system shall support restoration of backed-up data when required. | High         |

### 3.6.3 Future Enhancements

The following features were identified during discussion but are intentionally excluded from the current release. They do not represent unmet requirements of this release; they are deferred by deliberate scope decision.

- A second user role for Site Supervisors, including a simplified, localized (Bengali-language) mobile interface
- Supplier self-service accounts
- A client-facing communication portal
- General document repository across all record types
- In-app notifications
- Reporting and analytics dashboards
- BOQ import with automatic parsing and image/botanical-term lookup
- Integration with third-party accounting software
- Integration with the company's public e-commerce website
- Offline synchronization for field operations

## 3.7 MoSCoW Prioritization Summary

The following tables consolidate the priority of every functional requirement specified in Section 3.2, grouped by MoSCoW category, to provide a single-page overview of system scope.

### 3.7.1 Must Have-s

| **ID**   | **Requirement**                                                                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AUTH-001 | The system shall require the user to log in with a username/email and password before accessing any operational data.                                                            |
| AUTH-002 | The system shall terminate a session automatically after 30 minutes of inactivity.                                                                                               |
| INQ-001  | The system shall allow the user to create an Inquiry record capturing client name, contact information, and the channel of contact (phone, email, referral).                     |
| INQ-002  | The system shall allow free-text requirement notes to be attached to an Inquiry.                                                                                                 |
| INQ-004  | The system shall allow an Inquiry to hold zero or more attached Quotations.                                                                                                      |
| QUO-001  | The system shall allow the user to create a Quotation from a fixed template, pre-filling client name and contact details from the associated Inquiry.                            |
| QUO-002  | The system shall allow the user to add line items to a Quotation, each with description, quantity, rate, and calculated amount.                                                  |
| QUO-003  | The system shall automatically calculate the Quotation subtotal and total from all line items.                                                                                   |
| QUO-005  | The system shall support quotation versioning, allowing a new version of an existing Quotation to be created while preserving prior versions.                                    |
| QUO-006  | The system shall allow the user to export a Quotation as a formatted, printable document.                                                                                        |
| PRJ-001  | The system shall allow the user to convert an Inquiry with an accepted Quotation into a Project.                                                                                 |
| PRJ-002  | The system shall require every Project to specify a Billing Type of either One-Time or Recurring.                                                                                |
| PRJ-003  | The system shall allow the user to define one or more billing milestones for a One-Time project, each with a label, percentage, and status.                                      |
| PRJ-004  | The system shall pre-fill a default 50/25/25 milestone template when creating a One-Time project, which the user may edit.                                                       |
| PRJ-006  | The system shall allow the user to record and update a Project's status (e.g., Planning, In Progress, Completed).                                                                |
| PRJ-007  | The system shall display, for each Project, its associated Inquiry, Quotation, Client Purchase Order, Procurement records, Inventory allocations, and Invoices.                  |
| PRC-001  | The system shall allow the user to create a Procurement Request against a Project, listing required materials and quantities.                                                    |
| PRC-002  | The system shall allow the user to record a Supplier Purchase Order against a Procurement Request, including supplier, items, cost, and date.                                    |
| PRC-003  | The system shall allow the user to mark a Supplier Purchase Order as Ordered, Partially Received, or Received.                                                                   |
| PRC-004  | The system shall automatically increase Inventory stock quantities when a Supplier Purchase Order is marked Received.                                                            |
| INV-001  | The system shall maintain a current stock quantity for each inventory item.                                                                                                      |
| INV-002  | The system shall record a complete transaction history for each inventory item, including additions and deductions with date, quantity, and reason.                              |
| INV-003  | The system shall automatically decrease inventory stock when materials are issued to a Project.                                                                                  |
| INVC-001 | For a One-Time Project, the system shall allow the user to generate a milestone invoice by selecting a defined milestone, pre-filling the client, project, and milestone amount. |
| INVC-002 | For a Recurring Project, the system shall allow the user to generate a monthly invoice pre-filled with the contracted monthly rate and billing period.                           |
| INVC-003 | The system shall allow the user to add ad hoc line items, such as extra cost or damage cost, to a Recurring invoice before generation.                                           |
| INVC-004 | The system shall automatically calculate the invoice total from the base amount and any ad hoc line items.                                                                       |
| INVC-005 | The system shall allow the user to export a generated Invoice as a formatted, printable document.                                                                                |
| INVC-006 | The system shall allow the user to record a Payment against an Invoice, including amount and date, and shall track the invoice as Unpaid, Partially Paid, or Paid.               |

### 3.7.2 Should Have-s

| **ID**   | **Requirement**                                                                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AUTH-003 | The system shall allow the user to reset their password via a secure reset mechanism.                                                                                                           |
| AUTH-004 | The system's user data model shall include a role attribute, even though only one role (Administrator) is used in this release.                                                                 |
| INQ-003  | The system shall allow the user to record a Site Visit against an Inquiry, including date and visit notes.                                                                                      |
| INQ-005  | The system shall allow the user to mark an Inquiry as Won, Lost, or Open.                                                                                                                       |
| QUO-004  | The system shall allow the user to select from the company's predefined quotation formats.                                                                                                      |
| PRJ-005  | The system shall allow the user to assign a Supervisor to a Project by selecting from a maintained list or entering a name directly, without requiring the Supervisor to hold a system account. |
| CPO-001  | The system shall allow the user to record a Client Purchase Order against a Project, including PO number, date, and reference to the accepted Quotation.                                        |
| SUP-001  | The system shall allow the user to maintain a list of Suppliers with name, contact information, and supplied material categories.                                                               |
| INV-004  | The system shall allow the user to perform a manual stock adjustment with a required reason field.                                                                                              |
| LAB-001  | The system shall allow the user to record labour assigned to a Project, including worker name or type and number of workers, as a data record not requiring a system account.                   |
| MSK-001  | The system shall allow the user to generate a Mushak 6.3 VAT Chalan by entering the required field values, including date, amount, client, and description, into a fixed form layout.           |
| MSK-002  | The system shall export the completed Mushak 6.3 as a document matching the official form layout.                                                                                               |

### 3.7.3 Could Have-s

| **ID**  | **Requirement**                                                                                             |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| CPO-002 | The system shall allow the user to attach a scanned or uploaded copy of the Client Purchase Order document. |

# Appendix A

## Requirement Elicitation Summary

### A.1 Purpose

The requirements presented in this document were identified through a structured, retrospective requirement elicitation process conducted with the company's Proprietor/CEO. The objective was to understand the company's existing workflow, identify genuine operational pain points, and define a realistic, achievable functional scope for a short duration project.

### A.2 Elicitation Methods

| **Method**                   | **Purpose**                                                                                                                         |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Semi-structured interview    | To understand the existing business workflow, current pain points, and stakeholder priorities.                                      |
| Iterative requirement review | To progressively narrow an initially broad feature list to a scope achievable and defensible within a single semester.              |
| Workflow validation          | To confirm the Inquiry-to-Project business sequence against the company's actual practice, rather than an assumed generic workflow. |

### A.3 Stakeholders

| **Stakeholder**       | **Designation**  | **Responsibility**                                                             |
| --------------------- | ---------------- | ------------------------------------------------------------------------------ |
| Mohammad Raisul Islam | Proprietor & CEO | Business owner; sole intended system user; source of all elicited requirements |

### A.4 Key Findings

- The company currently has no shared system of record; the CEO personally tracks project status, inventory, and payments from memory, phone calls, and site visits.
- Client-facing documents (quotations, invoices, VAT chalans) follow fixed, repeatable formats but are currently produced manually, which is time-consuming and error-prone.
- A Project does not exist until a client accepts a Quotation; Inquiry, Site Visit, and Quotation activity precede and are distinct from Project execution.
- Milestone billing splits are commonly, but not always, 50/25/25, requiring an editable rather than fixed template.
- Day labourers and site supervisors are not realistic system users given field conditions, technical literacy, and language constraints; they are represented as data, not accounts.
- Suppliers conduct business directly with the CEO by phone or in person and have no need for system access.
- A client-facing portal is not appropriate, as the company cannot reasonably require its clients to adopt a new communication channel.

### A.5 Scope Validation

The requirement list, module tiering, and entity model presented in this document were reviewed against the company's actual workflow and validated with the primary stakeholder prior to finalization. The resulting scope intentionally favours a smaller number of fully functional modules over a larger number of shallow ones.

# Appendix B

## Glossary

| **Term**                | **Description**                                                             |
| ----------------------- | --------------------------------------------------------------------------- |
| BOQ                     | Bill of Quantities describing project requirements                          |
| Client Purchase Order   | Purchase order issued by a client authorizing project commencement          |
| Supplier Purchase Order | Purchase order issued by Green Garden Agricultural Co. to procure materials |
| Procurement             | Process of purchasing materials required for project execution              |
| Inventory Transaction   | Any addition to or deduction from inventory stock                           |
| Site Visit              | Physical inspection conducted before or during project execution            |
| Partial Payment         | Payment of a portion of an invoice amount according to contractual terms    |
| PWA                     | Progressive Web Application                                                 |
| Mushak 6.3              | Government-issued VAT chalan form completed for taxable transactions        |

# Appendix C

## Future Enhancements

The following features were identified during discussion but are intentionally excluded from the current project scope, as detailed in Section 3.6.3:

1. Site Supervisor user accounts with a simplified, localized mobile interface.
2. Supplier self-service accounts.
3. Client-facing communication portal.
4. General document repository.
5. In-app notifications.
6. Reporting and analytics dashboards.
7. Automated BOQ parsing with image and botanical-term recognition.
8. Integration with third-party accounting software.
9. Integration with the company's public e-commerce website.
10. Offline synchronization for field operations.