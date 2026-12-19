import type {
  ComplaintTicket,
  Customer,
  DeviceManagementRecord,
  EmiContract,
  EmiInstallment,
  EmiTenure,
  NotificationRecord,
  Payment,
  PhoneFinState,
  ReminderScheduleConfig,
  Sale,
  SmartphoneProduct,
} from '../types';
import {
  addMonths,
  calculateEmiSchedule,
  computeInstallmentStatus,
  DEMO_TODAY,
} from '../utils/formatters';

const CUSTOMERS: Customer[] = [
  {
    id: 'CUST-1001',
    fullName: 'Aarav Sharma',
    mobile: '+91 98201 44510',
    email: 'aarav.sharma@example.in',
    address: '402, Sapphire Heights, Andheri West',
    city: 'Mumbai',
    registrationDate: '2026-07-10',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1002',
    fullName: 'Priya Nair',
    mobile: '+91 98450 77123',
    email: 'priya.nair@example.in',
    address: '18, Indiranagar 2nd Stage',
    city: 'Bengaluru',
    registrationDate: '2026-07-18',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1003',
    fullName: 'Rohan Deshmukh',
    mobile: '+91 97654 33219',
    email: 'rohan.deshmukh@example.in',
    address: 'Plot 24, Kothrud Main Road',
    city: 'Pune',
    registrationDate: '2026-08-02',
    kycStatus: 'Verified',
    accountStatus: 'Flagged',
  },
  {
    id: 'CUST-1004',
    fullName: 'Ananya Iyer',
    mobile: '+91 98401 66208',
    email: 'ananya.iyer@example.in',
    address: '12B, Adyar Gandhi Nagar',
    city: 'Chennai',
    registrationDate: '2026-08-14',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1005',
    fullName: 'Vikramaditya Singh',
    mobile: '+91 98111 90452',
    email: 'vikram.singh@example.in',
    address: 'C-56, Malviya Nagar',
    city: 'Jaipur',
    registrationDate: '2026-08-22',
    kycStatus: 'Verified',
    accountStatus: 'Flagged',
  },
  {
    id: 'CUST-1006',
    fullName: 'Sneha Patel',
    mobile: '+91 98250 11890',
    email: 'sneha.patel@example.in',
    address: '7, Satellite Park Society',
    city: 'Ahmedabad',
    registrationDate: '2026-09-05',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1007',
    fullName: 'Karthik Subramanian',
    mobile: '+91 99402 51834',
    email: 'karthik.s@example.in',
    address: '89, RS Puram East',
    city: 'Coimbatore',
    registrationDate: '2026-09-12',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1008',
    fullName: 'Meera Krishnan',
    mobile: '+91 98950 22741',
    email: 'meera.krishnan@example.in',
    address: '21, Panampilly Nagar',
    city: 'Kochi',
    registrationDate: '2026-09-20',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1009',
    fullName: 'Arjun Verma',
    mobile: '+91 98104 67320',
    email: 'arjun.verma@example.in',
    address: 'B-12, Sector 18',
    city: 'Noida',
    registrationDate: '2026-10-01',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1010',
    fullName: 'Divya Kulkarni',
    mobile: '+91 98801 55392',
    email: 'divya.k@example.in',
    address: '305, Banjara Hills Road 12',
    city: 'Hyderabad',
    registrationDate: '2026-10-10',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1011',
    fullName: 'Siddharth Joshi',
    mobile: '+91 97112 88401',
    email: 'siddharth.j@example.in',
    address: '14, Civil Lines',
    city: 'Nagpur',
    registrationDate: '2026-10-18',
    kycStatus: 'Pending',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1012',
    fullName: 'Pooja Malhotra',
    mobile: '+91 98180 39012',
    email: 'pooja.malhotra@example.in',
    address: 'D-88, Saket',
    city: 'New Delhi',
    registrationDate: '2026-10-25',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1013',
    fullName: 'Rahul Chatterjee',
    mobile: '+91 98301 77412',
    email: 'rahul.c@example.in',
    address: '45, Salt Lake Sector V',
    city: 'Kolkata',
    registrationDate: '2026-11-04',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1014',
    fullName: 'Neha Gupta',
    mobile: '+91 98260 44190',
    email: 'neha.gupta@example.in',
    address: '19, Vijay Nagar',
    city: 'Indore',
    registrationDate: '2026-11-12',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
  {
    id: 'CUST-1015',
    fullName: 'Aditya Rao',
    mobile: '+91 99001 63829',
    email: 'aditya.rao@example.in',
    address: '72, Jayanagar 4th Block',
    city: 'Bengaluru',
    registrationDate: '2026-11-22',
    kycStatus: 'Verified',
    accountStatus: 'Active',
  },
];

const PRODUCTS: SmartphoneProduct[] = [
  // 17 Sold devices (matching 12 EMI + 5 Cash) + 3+ In-Stock models with stock quantities
  {
    id: 'PRD-2001',
    brand: 'Apple',
    modelName: 'iPhone 16 Pro',
    storage: '256 GB',
    colour: 'Desert Titanium',
    imei: '354829104829101',
    serialNumber: 'APL-16P-9901',
    purchasePrice: 108000,
    sellingPrice: 119900,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1001',
    soldSaleId: 'SALE-3001',
  },
  {
    id: 'PRD-2002',
    brand: 'Samsung',
    modelName: 'Galaxy S24 Ultra',
    storage: '256 GB',
    colour: 'Titanium Gray',
    imei: '356910283746502',
    serialNumber: 'SAM-S24U-8802',
    purchasePrice: 112000,
    sellingPrice: 124999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1002',
    soldSaleId: 'SALE-3002',
  },
  {
    id: 'PRD-2003',
    brand: 'OnePlus',
    modelName: 'OnePlus 13',
    storage: '256 GB',
    colour: 'Midnight Ocean',
    imei: '864920193847503',
    serialNumber: 'ONP-13-7703',
    purchasePrice: 61500,
    sellingPrice: 69999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1003',
    soldSaleId: 'SALE-3003',
  },
  {
    id: 'PRD-2004',
    brand: 'Apple',
    modelName: 'iPhone 16',
    storage: '128 GB',
    colour: 'Ultramarine',
    imei: '354829104829204',
    serialNumber: 'APL-16-6604',
    purchasePrice: 71000,
    sellingPrice: 79900,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1004',
    soldSaleId: 'SALE-3004',
  },
  {
    id: 'PRD-2005',
    brand: 'Vivo',
    modelName: 'Vivo V40 Pro',
    storage: '256 GB',
    colour: 'Ganges Blue',
    imei: '862194028374105',
    serialNumber: 'VIV-V40P-5505',
    purchasePrice: 44000,
    sellingPrice: 49999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1005',
    soldSaleId: 'SALE-3005',
  },
  {
    id: 'PRD-2006',
    brand: 'Samsung',
    modelName: 'Galaxy S24',
    storage: '256 GB',
    colour: 'Onyx Black',
    imei: '356910283746606',
    serialNumber: 'SAM-S24-4406',
    purchasePrice: 66000,
    sellingPrice: 74999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1006',
    soldSaleId: 'SALE-3006',
  },
  {
    id: 'PRD-2007',
    brand: 'Oppo',
    modelName: 'Oppo Reno 12 Pro',
    storage: '256 GB',
    colour: 'Space Brown',
    imei: '867420192837107',
    serialNumber: 'OPP-R12P-3307',
    purchasePrice: 32500,
    sellingPrice: 36999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1007',
    soldSaleId: 'SALE-3007',
  },
  {
    id: 'PRD-2008',
    brand: 'Xiaomi',
    modelName: 'Xiaomi 14 Ultra',
    storage: '512 GB',
    colour: 'Classic Black',
    imei: '869102938475108',
    serialNumber: 'XIA-14U-2208',
    purchasePrice: 88000,
    sellingPrice: 99999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1008',
    soldSaleId: 'SALE-3008',
  },
  {
    id: 'PRD-2009',
    brand: 'OnePlus',
    modelName: 'OnePlus 12R',
    storage: '256 GB',
    colour: 'Iron Gray',
    imei: '864920193847609',
    serialNumber: 'ONP-12R-1109',
    purchasePrice: 36000,
    sellingPrice: 41999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1009',
    soldSaleId: 'SALE-3009',
  },
  {
    id: 'PRD-2010',
    brand: 'Samsung',
    modelName: 'Galaxy A55 5G',
    storage: '128 GB',
    colour: 'Awesome Iceblue',
    imei: '356910283746710',
    serialNumber: 'SAM-A55-1010',
    purchasePrice: 33500,
    sellingPrice: 38999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1010',
    soldSaleId: 'SALE-3010',
  },
  {
    id: 'PRD-2011',
    brand: 'Apple',
    modelName: 'iPhone 15',
    storage: '128 GB',
    colour: 'Black',
    imei: '354829104829311',
    serialNumber: 'APL-15-1011',
    purchasePrice: 57500,
    sellingPrice: 64900,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1011',
    soldSaleId: 'SALE-3011',
  },
  {
    id: 'PRD-2012',
    brand: 'Vivo',
    modelName: 'Vivo X200',
    storage: '256 GB',
    colour: 'Natural Green',
    imei: '862194028374212',
    serialNumber: 'VIV-X200-1012',
    purchasePrice: 58000,
    sellingPrice: 65999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1012',
    soldSaleId: 'SALE-3012',
  },
  // 5 Cash Purchases
  {
    id: 'PRD-2013',
    brand: 'Xiaomi',
    modelName: 'Redmi Note 14 Pro+',
    storage: '256 GB',
    colour: 'Titan Black',
    imei: '869102938475213',
    serialNumber: 'XIA-RN14P-1013',
    purchasePrice: 26500,
    sellingPrice: 30999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1013',
    soldSaleId: 'SALE-3013',
  },
  {
    id: 'PRD-2014',
    brand: 'OnePlus',
    modelName: 'OnePlus Nord 4',
    storage: '256 GB',
    colour: 'Mercurial Silver',
    imei: '864920193847714',
    serialNumber: 'ONP-N4-1014',
    purchasePrice: 28000,
    sellingPrice: 32999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1014',
    soldSaleId: 'SALE-3014',
  },
  {
    id: 'PRD-2015',
    brand: 'Oppo',
    modelName: 'Oppo F27 Pro+',
    storage: '128 GB',
    colour: 'Midnight Navy',
    imei: '867420192837215',
    serialNumber: 'OPP-F27-1015',
    purchasePrice: 23500,
    sellingPrice: 27999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1015',
    soldSaleId: 'SALE-3015',
  },
  {
    id: 'PRD-2016',
    brand: 'Samsung',
    modelName: 'Galaxy Z Flip6',
    storage: '256 GB',
    colour: 'Silver Shadow',
    imei: '356910283746816',
    serialNumber: 'SAM-ZF6-1016',
    purchasePrice: 96000,
    sellingPrice: 109999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1001',
    soldSaleId: 'SALE-3016',
  },
  {
    id: 'PRD-2017',
    brand: 'Vivo',
    modelName: 'Vivo T3 Ultra',
    storage: '256 GB',
    colour: 'Frost Green',
    imei: '862194028374317',
    serialNumber: 'VIV-T3U-1017',
    purchasePrice: 28000,
    sellingPrice: 31999,
    stockQty: 0,
    availabilityStatus: 'Sold',
    soldToCustomerId: 'CUST-1004',
    soldSaleId: 'SALE-3017',
  },
  // Available Inventory for New Sales!
  {
    id: 'PRD-2018',
    brand: 'Apple',
    modelName: 'iPhone 16 Pro',
    storage: '256 GB',
    colour: 'Natural Titanium',
    imei: '354829104829418',
    serialNumber: 'APL-16P-1018',
    purchasePrice: 108000,
    sellingPrice: 119900,
    stockQty: 4,
    availabilityStatus: 'In Stock',
  },
  {
    id: 'PRD-2019',
    brand: 'Samsung',
    modelName: 'Galaxy S24 Ultra',
    storage: '256 GB',
    colour: 'Titanium Violet',
    imei: '356910283746919',
    serialNumber: 'SAM-S24U-1019',
    purchasePrice: 112000,
    sellingPrice: 124999,
    stockQty: 3,
    availabilityStatus: 'In Stock',
  },
  {
    id: 'PRD-2020',
    brand: 'OnePlus',
    modelName: 'OnePlus 13',
    storage: '256 GB',
    colour: 'Arctic Dawn',
    imei: '864920193847820',
    serialNumber: 'ONP-13-1020',
    purchasePrice: 61500,
    sellingPrice: 69999,
    stockQty: 2,
    availabilityStatus: 'Low Stock',
  },
];

interface EmiBlueprint {
  saleId: string;
  contractId: string;
  customerId: string;
  productId: string;
  saleDate: string;
  firstDueDate: string;
  downPayment: number;
  interestRate: number;
  tenureMonths: EmiTenure;
  financePartner: string;
  paidCount: number;
  deviceStatus?: DeviceManagementRecord['managementStatus'];
  restrictionStatus?: DeviceManagementRecord['currentRestrictionStatus'];
}

const EMI_BLUEPRINTS: EmiBlueprint[] = [
  {
    saleId: 'SALE-3001',
    contractId: 'EMI-4001',
    customerId: 'CUST-1001',
    productId: 'PRD-2001',
    saleDate: '2026-07-10',
    firstDueDate: '2026-08-05',
    downPayment: 29900,
    interestRate: 12,
    tenureMonths: 12,
    financePartner: 'HDFC Bank EasyEMI',
    paidCount: 4, // Aug, Sep, Oct, Nov paid; Dec 05 is Upcoming (tomorrow!)
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3002',
    contractId: 'EMI-4002',
    customerId: 'CUST-1002',
    productId: 'PRD-2002',
    saleDate: '2026-07-18',
    firstDueDate: '2026-08-04',
    downPayment: 34999,
    interestRate: 11.5,
    tenureMonths: 12,
    financePartner: 'Bajaj Finserv Consumer Durable',
    paidCount: 4, // Aug, Sep, Oct, Nov paid; 04 Dec 2026 is Due Today!
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3003',
    contractId: 'EMI-4003',
    customerId: 'CUST-1003',
    productId: 'PRD-2003',
    saleDate: '2026-08-02',
    firstDueDate: '2026-09-10',
    downPayment: 14999,
    interestRate: 14,
    tenureMonths: 9,
    financePartner: 'IDFC FIRST Retail Finance',
    paidCount: 1, // Sep paid; Oct 10 (55 days overdue) & Nov 10 (24 days overdue) -> Notice Issued, eligible!
    deviceStatus: 'Notice Issued',
    restrictionStatus: 'Notice Issued',
  },
  {
    saleId: 'SALE-3004',
    contractId: 'EMI-4004',
    customerId: 'CUST-1004',
    productId: 'PRD-2004',
    saleDate: '2026-08-14',
    firstDueDate: '2026-09-05',
    downPayment: 19900,
    interestRate: 0,
    tenureMonths: 6,
    financePartner: 'HDFC Bank EasyEMI',
    paidCount: 3, // Sep, Oct, Nov paid
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3005',
    contractId: 'EMI-4005',
    customerId: 'CUST-1005',
    productId: 'PRD-2005',
    saleDate: '2026-08-22',
    firstDueDate: '2026-09-15',
    downPayment: 9999,
    interestRate: 15,
    tenureMonths: 9,
    financePartner: 'TVS Credit SmartEMI',
    paidCount: 1, // Sep paid; Oct 15 & Nov 15 overdue -> Pending Eligibility Review
    deviceStatus: 'Pending Eligibility Review',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3006',
    contractId: 'EMI-4006',
    customerId: 'CUST-1006',
    productId: 'PRD-2006',
    saleDate: '2026-09-05',
    firstDueDate: '2026-10-05',
    downPayment: 24999,
    interestRate: 10,
    tenureMonths: 3,
    financePartner: 'ICICI Bank Consumer Finance',
    paidCount: 3, // Completed!
    deviceStatus: 'Restored',
    restrictionStatus: 'Restored',
  },
  {
    saleId: 'SALE-3007',
    contractId: 'EMI-4007',
    customerId: 'CUST-1007',
    productId: 'PRD-2007',
    saleDate: '2026-09-12',
    firstDueDate: '2026-10-10',
    downPayment: 6999,
    interestRate: 13.5,
    tenureMonths: 6,
    financePartner: 'Bajaj Finserv Consumer Durable',
    paidCount: 2, // Oct, Nov paid
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3008',
    contractId: 'EMI-4008',
    customerId: 'CUST-1008',
    productId: 'PRD-2008',
    saleDate: '2026-09-20',
    firstDueDate: '2026-10-15',
    downPayment: 29999,
    interestRate: 12,
    tenureMonths: 12,
    financePartner: 'HDFC Bank EasyEMI',
    paidCount: 2, // Oct, Nov paid
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3009',
    contractId: 'EMI-4009',
    customerId: 'CUST-1009',
    productId: 'PRD-2009',
    saleDate: '2026-10-01',
    firstDueDate: '2026-11-01',
    downPayment: 11999,
    interestRate: 14,
    tenureMonths: 6,
    financePartner: 'TVS Credit SmartEMI',
    paidCount: 0, // Nov 01 overdue (33 days) -> Restriction Simulated!
    deviceStatus: 'Restriction Simulated',
    restrictionStatus: 'Simulated Restriction',
  },
  {
    saleId: 'SALE-3010',
    contractId: 'EMI-4010',
    customerId: 'CUST-1010',
    productId: 'PRD-2010',
    saleDate: '2026-10-10',
    firstDueDate: '2026-11-04',
    downPayment: 8999,
    interestRate: 12,
    tenureMonths: 6,
    financePartner: 'Bajaj Finserv Consumer Durable',
    paidCount: 1, // Nov 04 paid; Dec 04 Due Today!
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3011',
    contractId: 'EMI-4011',
    customerId: 'CUST-1011',
    productId: 'PRD-2011',
    saleDate: '2026-10-18',
    firstDueDate: '2026-11-20',
    downPayment: 14900,
    interestRate: 13,
    tenureMonths: 12,
    financePartner: 'IDFC FIRST Retail Finance',
    paidCount: 0, // Nov 20 overdue (14 days) - single missed EMI, not yet eligible for restriction
    deviceStatus: 'Enrolled',
    restrictionStatus: 'None',
  },
  {
    saleId: 'SALE-3012',
    contractId: 'EMI-4012',
    customerId: 'CUST-1012',
    productId: 'PRD-2012',
    saleDate: '2026-10-25',
    firstDueDate: '2026-11-25',
    downPayment: 15999,
    interestRate: 11,
    tenureMonths: 9,
    financePartner: 'ICICI Bank Consumer Finance',
    paidCount: 1, // Nov 25 paid; Dec 25 upcoming
    deviceStatus: 'Active',
    restrictionStatus: 'None',
  },
];

export function buildSeedState(): PhoneFinState {
  const sales: Sale[] = [];
  const contracts: EmiContract[] = [];
  const installments: EmiInstallment[] = [];
  const payments: Payment[] = [];
  const devices: DeviceManagementRecord[] = [];
  const notifications: NotificationRecord[] = [];

  let paymentSeq = 5001;
  let receiptSeq = 101;
  let notifSeq = 7001;

  const methods: Payment['method'][] = ['UPI', 'Cash', 'Bank Transfer', 'Payment Gateway'];

  // 1. Build 12 EMI Sales, Contracts, Installments, Payments & Device Records
  EMI_BLUEPRINTS.forEach((bp, idx) => {
    const product = PRODUCTS.find((p) => p.id === bp.productId)!;
    const customer = CUSTOMERS.find((c) => c.id === bp.customerId)!;
    const financedAmount = product.sellingPrice - bp.downPayment;

    const calc = calculateEmiSchedule(
      financedAmount,
      bp.interestRate,
      bp.tenureMonths,
      bp.firstDueDate
    );

    sales.push({
      id: bp.saleId,
      customerId: bp.customerId,
      productId: bp.productId,
      imei: product.imei,
      saleDate: bp.saleDate,
      paymentType: 'EMI',
      sellingPrice: product.sellingPrice,
      downPayment: bp.downPayment,
      financedAmount,
      emiContractId: bp.contractId,
    });

    // Record Down Payment
    payments.push({
      id: `PAY-${paymentSeq++}`,
      receiptNumber: `RCP-2026-0${receiptSeq++}`,
      contractId: bp.contractId,
      saleId: bp.saleId,
      customerId: bp.customerId,
      amount: bp.downPayment,
      paymentDate: bp.saleDate,
      method: idx % 2 === 0 ? 'UPI' : 'Cash',
      verificationStatus: 'Successful',
      referenceNo: `DP-${bp.saleId.slice(-4)}-${100 + idx}`,
      notes: 'Down payment at store checkout',
    });

    const contractInstallments: EmiInstallment[] = calc.schedule.map((row) => {
      const isPaid = row.installmentNumber <= bp.paidCount;
      const paidAmount = isPaid ? row.emiAmount : 0;
      const paidDate = isPaid ? row.dueDate : undefined;
      const status = computeInstallmentStatus(row.dueDate, row.emiAmount, paidAmount, DEMO_TODAY);

      const instId = `INST-${bp.contractId.slice(-4)}-${String(row.installmentNumber).padStart(2, '0')}`;

      if (isPaid) {
        payments.push({
          id: `PAY-${paymentSeq++}`,
          receiptNumber: `RCP-2026-0${receiptSeq++}`,
          contractId: bp.contractId,
          saleId: bp.saleId,
          customerId: bp.customerId,
          installmentId: instId,
          amount: row.emiAmount,
          paymentDate: row.dueDate,
          method: methods[(idx + row.installmentNumber) % methods.length],
          verificationStatus: 'Successful',
          referenceNo: `UTR${20260000 + paymentSeq}`,
          notes: `EMI #${row.installmentNumber} installment`,
        });
      }

      return {
        id: instId,
        contractId: bp.contractId,
        installmentNumber: row.installmentNumber,
        dueDate: row.dueDate,
        emiAmount: row.emiAmount,
        principalPart: row.principalPart,
        interestPart: row.interestPart,
        paidAmount,
        paidDate,
        status,
      };
    });

    installments.push(...contractInstallments);

    // Determine Contract Status from installments
    const allPaid = contractInstallments.every((i) => i.status === 'Paid');
    const hasOverdue = contractInstallments.some((i) => i.status === 'Overdue');
    const hasDueToday = contractInstallments.some((i) => i.status === 'Due Today');

    let status: EmiContract['status'] = 'Active';
    if (allPaid) status = 'Completed';
    else if (hasOverdue) status = bp.contractId === 'EMI-4005' ? 'Under Review' : 'Overdue';
    else if (hasDueToday) status = 'Payment Due';

    contracts.push({
      id: bp.contractId,
      saleId: bp.saleId,
      customerId: bp.customerId,
      productId: bp.productId,
      imei: product.imei,
      sellingPrice: product.sellingPrice,
      downPayment: bp.downPayment,
      financedAmount,
      interestRate: bp.interestRate,
      tenureMonths: bp.tenureMonths,
      monthlyEmi: calc.monthlyEmi,
      totalPayable: calc.totalPayable,
      firstDueDate: bp.firstDueDate,
      financePartner: bp.financePartner,
      agreementRef: `AGR-${bp.financePartner.slice(0, 4).toUpperCase()}-${202600 + idx}`,
      consentRecorded: true,
      consentTimestamp: `${bp.saleDate}T14:20:00+05:30`,
      status,
    });

    // Device Management Record
    const isEligibleDemo = bp.contractId === 'EMI-4003' || bp.contractId === 'EMI-4009';
    const isUnderReview = bp.contractId === 'EMI-4005';

    const history: DeviceManagementRecord['history'] = [
      {
        id: `AUD-${idx}-1`,
        timestamp: `${bp.saleDate}T14:25:00+05:30`,
        action: 'Device Enrolled',
        actor: 'Store POS System',
        details: `Enrolled ${product.brand} ${product.modelName} (IMEI: ${product.imei}) under ${bp.financePartner} consent.`,
      },
    ];

    if (bp.deviceStatus === 'Notice Issued' || bp.deviceStatus === 'Restriction Simulated') {
      history.push({
        id: `AUD-${idx}-2`,
        timestamp: '2026-11-22T10:30:00+05:30',
        action: 'Formal Overdue Notice Issued',
        actor: 'Accounts Executive',
        details: 'Formal 7-day payment notice issued via SMS, Email, and App Notification.',
      });
    }

    if (bp.deviceStatus === 'Restriction Simulated') {
      history.push({
        id: `AUD-${idx}-3`,
        timestamp: '2026-12-01T16:15:00+05:30',
        action: 'Simulated Restriction Activated',
        actor: 'Super Admin',
        details: 'Policy checklist verified (RBI review, lender auth, consent, 30+ DPD). Demo restriction overlay enabled; SOS & calls protected.',
      });
    }

    devices.push({
      id: `DEV-${6001 + idx}`,
      imei: product.imei,
      customerId: bp.customerId,
      contractId: bp.contractId,
      deviceModel: `${product.brand} ${product.modelName}`,
      enrollmentStatus: 'Enrolled',
      financeConsentStatus: 'Consented',
      managementStatus: bp.deviceStatus ?? 'Active',
      lastSyncAt: '2026-12-04T09:15:00+05:30',
      currentRestrictionStatus: bp.restrictionStatus ?? 'None',
      policyChecklist: {
        rbiComplianceReviewed: isEligibleDemo || isUnderReview,
        lenderAuthorized: isEligibleDemo || isUnderReview,
        explicitConsent: true,
        oemOsSupported: true,
        noticePeriodServed: isEligibleDemo,
      },
      history,
    });

    // Seed sample notifications for overdue / due today / upcoming
    if (bp.contractId === 'EMI-4001') {
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: bp.customerId,
        contractId: bp.contractId,
        title: 'Upcoming EMI Reminder',
        message: `Your EMI #5 of ₹${calc.monthlyEmi.toLocaleString('en-IN')} for ${product.modelName} is due on 05 Dec 2026.`,
        channel: 'Mobile Push',
        triggerType: '1d_before',
        status: 'Sent',
        scheduledFor: '2026-12-04T09:00:00+05:30',
        sentAt: '2026-12-04T09:00:00+05:30',
        read: false,
        linkTarget: 'emi',
      });
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: bp.customerId,
        contractId: bp.contractId,
        title: 'EMI Payment Received',
        message: `Thank you! Your EMI #4 payment of ₹${calc.monthlyEmi.toLocaleString('en-IN')} has been received successfully.`,
        channel: 'SMS',
        triggerType: 'payment_success',
        status: 'Sent',
        scheduledFor: '2026-11-05T11:15:00+05:30',
        sentAt: '2026-11-05T11:15:00+05:30',
        read: true,
        linkTarget: 'payments',
      });
    }

    if (hasDueToday) {
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: bp.customerId,
        contractId: bp.contractId,
        title: 'EMI Due Today',
        message: `Reminder: Your EMI of ₹${calc.monthlyEmi.toLocaleString('en-IN')} for ${product.modelName} is due today (04 Dec 2026).`,
        channel: 'WhatsApp',
        triggerType: 'on_due',
        status: 'Sent',
        scheduledFor: '2026-12-04T08:30:00+05:30',
        sentAt: '2026-12-04T08:30:00+05:30',
        read: false,
        linkTarget: 'emi',
      });
    }

    if (hasOverdue) {
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: bp.customerId,
        contractId: bp.contractId,
        title: 'Overdue EMI Notice',
        message: `Your payment for ${product.modelName} (${bp.contractId}) is overdue. Please review your outstanding balance.`,
        channel: 'Email',
        triggerType: 'after_due',
        status: 'Sent',
        scheduledFor: '2026-11-25T10:00:00+05:30',
        sentAt: '2026-11-25T10:00:00+05:30',
        read: false,
        linkTarget: 'emi',
      });
    }

    if (bp.deviceStatus === 'Restriction Simulated') {
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: bp.customerId,
        contractId: bp.contractId,
        title: 'Device Finance Account Update',
        message: `Your device finance account (${bp.contractId}) has an important update regarding simulated device restriction.`,
        channel: 'Mobile Push',
        triggerType: 'device_notice',
        status: 'Sent',
        scheduledFor: '2026-12-01T16:20:00+05:30',
        sentAt: '2026-12-01T16:20:00+05:30',
        read: false,
        linkTarget: 'devices',
      });
    }

    // Add one failed & one scheduled notification for realistic admin view
    if (idx === 4) {
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: customer.id,
        contractId: bp.contractId,
        title: 'SMS Delivery Failed',
        message: `SMS reminder for ${bp.contractId} could not be delivered (DND / carrier timeout).`,
        channel: 'SMS',
        triggerType: 'after_due',
        status: 'Failed',
        scheduledFor: '2026-11-28T10:00:00+05:30',
        read: false,
        linkTarget: 'emi',
      });
    }
    if (idx === 11) {
      notifications.push({
        id: `NOTIF-${notifSeq++}`,
        customerId: customer.id,
        contractId: bp.contractId,
        title: '7-Day Upcoming EMI Reminder',
        message: `Your EMI #2 of ₹${calc.monthlyEmi.toLocaleString('en-IN')} is scheduled for 25 Dec 2026.`,
        channel: 'Mobile Push',
        triggerType: '7d_before',
        status: 'Scheduled',
        scheduledFor: addMonths('2026-12-18', 0) + 'T09:00:00+05:30',
        read: false,
        linkTarget: 'emi',
      });
    }
  });

  // 2. Build 5 Cash Purchases
  const cashBlueprints = [
    { saleId: 'SALE-3013', customerId: 'CUST-1013', productId: 'PRD-2013', saleDate: '2026-11-04', method: 'UPI' as const },
    { saleId: 'SALE-3014', customerId: 'CUST-1014', productId: 'PRD-2014', saleDate: '2026-11-12', method: 'Cash' as const },
    { saleId: 'SALE-3015', customerId: 'CUST-1015', productId: 'PRD-2015', saleDate: '2026-11-22', method: 'Bank Transfer' as const },
    { saleId: 'SALE-3016', customerId: 'CUST-1001', productId: 'PRD-2016', saleDate: '2026-11-28', method: 'UPI' as const },
    { saleId: 'SALE-3017', customerId: 'CUST-1004', productId: 'PRD-2017', saleDate: '2026-12-02', method: 'Payment Gateway' as const },
  ];

  cashBlueprints.forEach((cb, i) => {
    const product = PRODUCTS.find((p) => p.id === cb.productId)!;
    sales.push({
      id: cb.saleId,
      customerId: cb.customerId,
      productId: cb.productId,
      imei: product.imei,
      saleDate: cb.saleDate,
      paymentType: 'Cash',
      sellingPrice: product.sellingPrice,
      downPayment: product.sellingPrice,
      financedAmount: 0,
    });

    payments.push({
      id: `PAY-${paymentSeq++}`,
      receiptNumber: `RCP-2026-0${receiptSeq++}`,
      saleId: cb.saleId,
      customerId: cb.customerId,
      amount: product.sellingPrice,
      paymentDate: cb.saleDate,
      method: cb.method,
      verificationStatus: 'Successful',
      referenceNo: `CASH-${2026500 + i}`,
      notes: `Full cash/instant payment for ${product.brand} ${product.modelName}`,
    });
  });

  // Add one pending & one failed payment for payment verification workflow demo
  payments.push({
    id: `PAY-${paymentSeq++}`,
    receiptNumber: `RCP-2026-0${receiptSeq++}`,
    contractId: 'EMI-4003',
    saleId: 'SALE-3003',
    customerId: 'CUST-1003',
    installmentId: 'INST-4003-02',
    amount: 6512,
    paymentDate: '2026-12-03',
    method: 'Bank Transfer',
    verificationStatus: 'Pending',
    referenceNo: 'NEFT99381726',
    notes: 'Awaiting bank reconciliation confirmation',
  });

  const reminderConfig: ReminderScheduleConfig = {
    daysBefore: [7, 3, 1],
    onDueDate: true,
    daysAfterDue: [1, 7, 15],
    channels: {
      'Mobile Push': true,
      SMS: true,
      Email: true,
      WhatsApp: false,
    },
  };

  const complaints: ComplaintTicket[] = [
    {
      id: 'TKT-8001',
      customerId: 'CUST-1003',
      contractId: 'EMI-4003',
      category: 'Request Payment Confirmation',
      subject: 'NEFT transfer made for October EMI',
      description: 'I transferred ₹6,512 via NEFT (Ref: NEFT99381726) yesterday. Please verify and update my EMI status.',
      status: 'In Review',
      createdAt: '2026-12-03T15:20:00+05:30',
      updatedAt: '2026-12-04T09:10:00+05:30',
      resolutionNote: 'Accounts team is verifying bank statement.',
    },
    {
      id: 'TKT-8002',
      customerId: 'CUST-1009',
      contractId: 'EMI-4009',
      category: 'Device Restriction Query',
      subject: 'Clarification on simulated device restriction notice',
      description: 'My app shows a simulated restriction notice. I want to clear my overdue EMI via UPI today.',
      status: 'Open',
      createdAt: '2026-12-04T10:05:00+05:30',
      updatedAt: '2026-12-04T10:05:00+05:30',
    },
  ];

  return {
    customers: CUSTOMERS,
    products: PRODUCTS,
    sales,
    contracts,
    installments,
    payments,
    devices,
    notifications,
    reminderConfig,
    complaints,
  };
}
