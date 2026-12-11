export const FUELS = ["Petrol", "Diesel", "CNG", "Electric", "Hybrid"] as const;
export const TRANSMISSIONS = ["Manual", "Automatic"] as const;
export const BODY_TYPES = ["SUV", "Sedan", "Hatchback", "MUV", "Luxury", "Coupe", "Convertible"] as const;
export const CAR_STATUSES = ["AVAILABLE", "BOOKED", "SOLD", "HIDDEN"] as const;
export const LEAD_STATUSES = ["NEW", "CONTACTED", "VISIT", "CLOSED", "LOST"] as const;
export const LEAD_TYPES = ["BUY", "SELL", "CONTACT"] as const;
export const BUDGETS = [
  { value: "0-500000", label: "Under ₹5 Lakh" },
  { value: "500000-1000000", label: "₹5 – 10 Lakh" },
  { value: "1000000-2000000", label: "₹10 – 20 Lakh" },
  { value: "2000000-4000000", label: "₹20 – 40 Lakh" },
  { value: "4000000-0", label: "Above ₹40 Lakh" },
] as const;
/** Homepage "What's your budget?" brackets; also the catalogue's quick Price Range choices. */
export const HOME_BUDGETS = [
  { value: "0-500000", label: "Under ₹5 Lakh" },
  { value: "500000-1000000", label: "₹5 Lakh – ₹10 Lakh" },
  { value: "1000000-2000000", label: "₹10 Lakh – ₹20 Lakh" },
  { value: "2000000-0", label: "₹20 Lakh & Above" },
] as const;
export const MODEL_BODY_TABS = ["All", "Hatchback", "Sedan", "SUV", "MUV"] as const;
export const PAGE_SIZE = 12;
export const BRANDS = [
  "Maruti Suzuki", "Hyundai", "Tata", "Mahindra", "Kia", "Toyota", "Honda", "MG", "Skoda", "Volkswagen", "Renault", "Nissan",
  "Ford", "Jeep", "Mercedes-Benz", "BMW", "Audi", "Volvo", "Land Rover", "Jaguar", "Lexus", "Porsche", "Mini", "Citroen",
];
