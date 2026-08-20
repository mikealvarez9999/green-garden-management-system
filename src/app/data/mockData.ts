import type {
  Inquiry, Quotation, Project, ProcurementRequest, SupplierPO, Supplier,
  InventoryItem, LabourAssignment, Invoice, MushakChalan,
} from "../types";

export const inquiries: Inquiry[] = [
  {
    id: "INQ-004",
    clientName: "Grameenphone Ltd",
    contactPerson: "Farhana Islam",
    phone: "01711-223344",
    email: "farhana.islam@grameenphone.com",
    contactChannel: "email",
    requirementNotes: "Rooftop garden requirement for the Gulshan corporate office. Client wants low-maintenance native plants and a small seating area. Provided a rough BOQ.",
    createdDate: "2026-06-28",
    status: "open",
    siteVisits: [{ id: "SV-010", date: "2026-07-02", notes: "Roof area approx. 1,800 sq ft. Drainage present. Load capacity to be confirmed with client's structural team." }],
    quotationIds: ["QUO-004"],
  },
  {
    id: "INQ-003",
    clientName: "Uttara Group",
    contactPerson: "Kamrul Hasan",
    phone: "01819-556677",
    email: "kamrul.hasan@uttaragroup.com",
    contactChannel: "phone",
    requirementNotes: "Monthly garden maintenance for residential compound in Uttara Sector 11.",
    createdDate: "2026-05-10",
    status: "won",
    siteVisits: [],
    quotationIds: ["QUO-003"],
    convertedProjectId: "PRJ-003",
  },
  {
    id: "INQ-002",
    clientName: "Aga Khan Foundation",
    contactPerson: "Nasrin Chowdhury",
    phone: "01911-889900",
    email: "n.chowdhury@akf-bd.org",
    contactChannel: "referral",
    requirementNotes: "Landscape design for new office premises in Baridhara. Client to provide full BOQ.",
    createdDate: "2026-04-02",
    status: "won",
    siteVisits: [{ id: "SV-005", date: "2026-04-06", notes: "Site cleared, ready for design work. Client wants shaded walkway." }],
    quotationIds: ["QUO-002"],
    convertedProjectId: "PRJ-002",
  },
  {
    id: "INQ-001",
    clientName: "Sumitomo Corporation",
    contactPerson: "Tanvir Ahmed",
    phone: "01611-334455",
    email: "tanvir.ahmed@sumitomo-bd.com",
    contactChannel: "email",
    requirementNotes: "Full landscaping for new factory premises in Savar, including boundary plantation.",
    createdDate: "2026-02-15",
    status: "won",
    siteVisits: [{ id: "SV-001", date: "2026-02-20", notes: "Large open site, approx. 3 acres. Soil sample taken." }],
    quotationIds: ["QUO-001"],
    convertedProjectId: "PRJ-001",
  },
  {
    id: "INQ-005",
    clientName: "Dhaka City Corporation (North)",
    contactPerson: "Md. Shahidul Islam",
    phone: "01755-112233",
    email: "shahidul.islam@dncc.gov.bd",
    contactChannel: "phone",
    requirementNotes: "Median plantation, quote requested but not pursued further.",
    createdDate: "2026-03-01",
    status: "lost",
    siteVisits: [],
    quotationIds: [],
  },
];

export const quotations: Quotation[] = [
  {
    id: "QUO-001",
    inquiryId: "INQ-001",
    template: "landscaping",
    versions: [
      {
        version: 1,
        createdDate: "2026-02-22",
        lineItems: [
          { id: "L1", description: "Boundary plantation (Neem, Mahogany saplings)", quantity: 200, rate: 450 },
          { id: "L2", description: "Lawn preparation and turfing", quantity: 1, rate: 850000 },
          { id: "L3", description: "Irrigation line installation", quantity: 1, rate: 320000 },
        ],
        termsNotes: "50% advance, 25% at 50% completion, 25% within 7 working days of final bill.",
        status: "accepted",
      },
    ],
  },
  {
    id: "QUO-002",
    inquiryId: "INQ-002",
    template: "landscaping",
    versions: [
      {
        version: 1,
        createdDate: "2026-04-08",
        lineItems: [
          { id: "L1", description: "Landscape design and shaded walkway", quantity: 1, rate: 1200000 },
        ],
        termsNotes: "Initial proposal.",
        status: "rejected",
      },
      {
        version: 2,
        createdDate: "2026-04-15",
        lineItems: [
          { id: "L1", description: "Landscape design and shaded walkway (revised scope)", quantity: 1, rate: 980000 },
        ],
        termsNotes: "Revised after client requested reconsideration; reduced walkway coverage.",
        status: "accepted",
      },
    ],
  },
  {
    id: "QUO-003",
    inquiryId: "INQ-003",
    template: "maintenance",
    versions: [
      {
        version: 1,
        createdDate: "2026-05-12",
        lineItems: [
          { id: "L1", description: "Monthly garden maintenance - Uttara Sector 11 compound", quantity: 1, rate: 45000 },
        ],
        termsNotes: "Monthly recurring billing, payable within 7 days of invoice.",
        status: "accepted",
      },
    ],
  },
  {
    id: "QUO-004",
    inquiryId: "INQ-004",
    template: "landscaping",
    versions: [
      {
        version: 1,
        createdDate: "2026-07-04",
        lineItems: [
          { id: "L1", description: "Rooftop garden - native plants, seating area", quantity: 1, rate: 620000 },
        ],
        termsNotes: "Awaiting client response.",
        status: "sent",
      },
    ],
  },
];

export const projects: Project[] = [
  {
    id: "PRJ-001",
    name: "Sumitomo Factory Landscaping",
    client: "Sumitomo Corporation",
    location: "Savar, Dhaka",
    billingType: "one-time",
    status: "in-progress",
    progress: 65,
    contractValue: 1460000,
    supervisor: "Abdul Karim",
    startDate: "2026-03-01",
    sourceInquiryId: "INQ-001",
    sourceQuotationId: "QUO-001",
    milestones: [
      { id: "M1", label: "Advance", percentage: 50, status: "paid" },
      { id: "M2", label: "50% Completion", percentage: 25, status: "invoiced" },
      { id: "M3", label: "Final Bill", percentage: 25, status: "pending" },
    ],
    clientPO: { poNumber: "SUM-PO-2026-014", date: "2026-02-26", fileAttached: true },
  },
  {
    id: "PRJ-002",
    name: "Aga Khan Foundation Office Landscape",
    client: "Aga Khan Foundation",
    location: "Baridhara, Dhaka",
    billingType: "one-time",
    status: "in-progress",
    progress: 30,
    contractValue: 980000,
    supervisor: "Rafiqul Islam",
    startDate: "2026-04-20",
    sourceInquiryId: "INQ-002",
    sourceQuotationId: "QUO-002",
    milestones: [
      { id: "M1", label: "Advance", percentage: 50, status: "paid" },
      { id: "M2", label: "50% Completion", percentage: 25, status: "pending" },
      { id: "M3", label: "Final Bill", percentage: 25, status: "pending" },
    ],
    clientPO: { poNumber: "AKF-2026-0091", date: "2026-04-18", fileAttached: true },
  },
  {
    id: "PRJ-003",
    name: "Uttara Sector 11 Garden Maintenance",
    client: "Uttara Group",
    location: "Uttara, Dhaka",
    billingType: "recurring",
    status: "in-progress",
    progress: 0,
    contractValue: 0,
    monthlyRate: 45000,
    supervisor: "Jashim Uddin",
    startDate: "2026-05-15",
    sourceInquiryId: "INQ-003",
    sourceQuotationId: "QUO-003",
    milestones: [],
  },
];

export const procurementRequests: ProcurementRequest[] = [
  {
    id: "PRC-001",
    projectId: "PRJ-001",
    materials: [{ name: "Neem saplings", quantity: "120 units" }, { name: "Mahogany saplings", quantity: "80 units" }, { name: "Irrigation pipe (2 inch)", quantity: "300 m" }],
    date: "2026-03-03",
    status: "fulfilled",
  },
  {
    id: "PRC-002",
    projectId: "PRJ-002",
    materials: [{ name: "Paver blocks", quantity: "600 sq ft" }, { name: "Ornamental shrubs", quantity: "150 units" }],
    date: "2026-04-25",
    status: "ordered",
  },
];

export const supplierPOs: SupplierPO[] = [
  {
    id: "SPO-001",
    procurementRequestId: "PRC-001",
    supplierId: "SUP-001",
    items: [{ name: "Neem saplings", quantity: "120 units" }, { name: "Mahogany saplings", quantity: "80 units" }],
    cost: 90000,
    date: "2026-03-04",
    status: "received",
  },
  {
    id: "SPO-002",
    procurementRequestId: "PRC-001",
    supplierId: "SUP-002",
    items: [{ name: "Irrigation pipe (2 inch)", quantity: "300 m" }],
    cost: 135000,
    date: "2026-03-05",
    status: "received",
  },
  {
    id: "SPO-003",
    procurementRequestId: "PRC-002",
    supplierId: "SUP-003",
    items: [{ name: "Paver blocks", quantity: "600 sq ft" }],
    cost: 210000,
    date: "2026-04-26",
    status: "partially-received",
  },
];

export const suppliers: Supplier[] = [
  { id: "SUP-001", name: "Green Nursery & Saplings", contactPerson: "Md. Yusuf", phone: "01712-445566", categories: ["Plants", "Saplings"] },
  { id: "SUP-002", name: "Bengal Irrigation Supplies", contactPerson: "Selim Reza", phone: "01812-778899", categories: ["Irrigation", "Piping"] },
  { id: "SUP-003", name: "Dhaka Landscape Materials", contactPerson: "Anwar Hossain", phone: "01912-334422", categories: ["Paving", "Hardscape"] },
];

export const inventoryItems: InventoryItem[] = [
  {
    id: "INV-001", name: "Neem Saplings", category: "Plants", unit: "unit", currentStock: 40, reorderLevel: 20,
    transactions: [
      { id: "T1", itemId: "INV-001", type: "addition", quantity: 120, date: "2026-03-04", reason: "Received from Green Nursery & Saplings (SPO-001)" },
      { id: "T2", itemId: "INV-001", type: "deduction", quantity: 80, date: "2026-03-10", reason: "Issued to PRJ-001" },
    ],
  },
  {
    id: "INV-002", name: "Irrigation Pipe (2 inch)", category: "Hardware", unit: "meter", currentStock: 150, reorderLevel: 50,
    transactions: [
      { id: "T3", itemId: "INV-002", type: "addition", quantity: 300, date: "2026-03-05", reason: "Received from Bengal Irrigation Supplies (SPO-002)" },
      { id: "T4", itemId: "INV-002", type: "deduction", quantity: 150, date: "2026-03-12", reason: "Issued to PRJ-001" },
    ],
  },
  {
    id: "INV-003", name: "Paver Blocks", category: "Hardscape", unit: "sq ft", currentStock: 300, reorderLevel: 100,
    transactions: [
      { id: "T5", itemId: "INV-003", type: "addition", quantity: 300, date: "2026-04-27", reason: "Partial delivery from Dhaka Landscape Materials (SPO-003)" },
    ],
  },
  {
    id: "INV-004", name: "Garden Soil (Premium)", category: "Consumables", unit: "bag", currentStock: 18, reorderLevel: 25,
    transactions: [
      { id: "T6", itemId: "INV-004", type: "adjustment", quantity: -4, date: "2026-06-01", reason: "Damaged bags removed during monsoon storage check" },
    ],
  },
];

export const labourAssignments: LabourAssignment[] = [
  { id: "LAB-001", projectId: "PRJ-001", workerType: "General labourer", count: 8, date: "2026-03-01" },
  { id: "LAB-002", projectId: "PRJ-001", workerType: "Mason", count: 2, date: "2026-03-15" },
  { id: "LAB-003", projectId: "PRJ-002", workerType: "General labourer", count: 5, date: "2026-04-20" },
];

export const invoices: Invoice[] = [
  {
    id: "INVC-001", projectId: "PRJ-001", type: "milestone", milestoneId: "M1",
    baseAmount: 730000, adHocLineItems: [], totalAmount: 730000, status: "paid",
    payments: [{ id: "P1", amount: 730000, date: "2026-03-02" }], issueDate: "2026-03-01",
  },
  {
    id: "INVC-002", projectId: "PRJ-001", type: "milestone", milestoneId: "M2",
    baseAmount: 365000, adHocLineItems: [{ id: "A1", description: "Additional soil levelling (client requested)", amount: 18000 }],
    totalAmount: 383000, status: "partially-paid",
    payments: [{ id: "P2", amount: 200000, date: "2026-06-20" }], issueDate: "2026-06-15",
  },
  {
    id: "INVC-003", projectId: "PRJ-002", type: "milestone", milestoneId: "M1",
    baseAmount: 490000, adHocLineItems: [], totalAmount: 490000, status: "paid",
    payments: [{ id: "P3", amount: 490000, date: "2026-04-22" }], issueDate: "2026-04-20",
  },
  {
    id: "INVC-004", projectId: "PRJ-003", type: "recurring", billingPeriod: "June 2026",
    baseAmount: 45000, adHocLineItems: [], totalAmount: 45000, status: "paid",
    payments: [{ id: "P4", amount: 45000, date: "2026-07-02" }], issueDate: "2026-06-30",
  },
  {
    id: "INVC-005", projectId: "PRJ-003", type: "recurring", billingPeriod: "July 2026",
    baseAmount: 45000, adHocLineItems: [{ id: "A2", description: "Storm damage cleanup", amount: 6000 }],
    totalAmount: 51000, status: "unpaid",
    payments: [], issueDate: "2026-07-31",
  },
];

export const mushakChalans: MushakChalan[] = [
  { id: "MSK-001", date: "2026-03-02", clientName: "Sumitomo Corporation", description: "Advance payment - landscaping services", amount: 730000, vatAmount: 109500 },
  { id: "MSK-002", date: "2026-04-22", clientName: "Aga Khan Foundation", description: "Advance payment - landscaping services", amount: 490000, vatAmount: 73500 },
];

export const companyProfile = {
  name: "Green Garden Agricultural Co.",
  ownerName: "Mohammad Raisul Islam",
  designation: "Proprietor & CEO",
  email: "greengardenbd@yahoo.com",
  phone: "01911-380785",
  address: "29 Main Road, Block D, Aftabnagar, Badda, Dhaka 1212, Bangladesh",
};
