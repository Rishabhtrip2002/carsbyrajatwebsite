// Creates the first ADMIN user from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env.
// Usage: npm run db:seed            → admin only
//        npm run db:seed -- --demo  → admin + demo cars (for local testing only)
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";

// tiny .env loader (no dependency)
if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const prisma = new PrismaClient();
if (!process.argv.includes("--cars-only")) {
  const email = (process.env.SEED_ADMIN_EMAIL || "").toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD || "";


  if (!email || password.length < 10) {
    console.error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 10 chars) in .env");
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin ${email} already exists — skipping.`);
  } else {
    await prisma.user.create({
      data: { name: "Rajat", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
    });
    console.log(`Created admin ${email}`);
  }
}

if (process.argv.includes("--demo") || process.argv.includes("--cars-only")) {
  if (!process.env.DATABASE_URL?.startsWith("file:")) throw new Error("Demo cars require local SQLite.");
  const demo = [
    ["Hyundai", "Creta", "SX(O) 1.5 Diesel AT", 2021, 1475000, 38000, "Diesel", "Automatic", "SUV", 1, "MH-31"],
    ["Maruti Suzuki", "Swift", "ZXi Plus", 2020, 585000, 42000, "Petrol", "Manual", "Hatchback", 1, "MH-31"],
    ["Toyota", "Fortuner", "4x2 AT", 2019, 3150000, 64000, "Diesel", "Automatic", "SUV", 2, "MH-40"],
    ["Honda", "City", "VX CVT", 2022, 1225000, 21000, "Petrol", "Automatic", "Sedan", 1, "MH-31"],
    ["Mercedes-Benz", "C-Class", "C 220d", 2018, 2890000, 55000, "Diesel", "Automatic", "Luxury", 1, "MH-01"],
    ["Mahindra", "XUV700", "AX7 L", 2023, 2350000, 18000, "Diesel", "Automatic", "SUV", 1, "MH-31"],
    ["Kia", "Seltos", "HTX 1.5", 2021, 1199000, 33000, "Petrol", "Manual", "SUV", 1, "MH-49"],
    ["Tata", "Nexon", "XZ Plus", 2020, 799000, 47000, "Petrol", "Manual", "SUV", 2, "MH-31"],
  ];
  for (const [brand, model, variant, year, price, kmDriven, fuel, transmission, bodyType, owners, regState] of demo) {
    const file = "sample-" + model.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const slug = "demo-" + `${year}-${brand}-${model}-${variant}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    await prisma.car.upsert({
      where: { slug },
      update: {},
      create: {
        slug, brand, model, variant: variant + " (Demo)", year, price, kmDriven, fuel, transmission, bodyType, owners, regState,
        description: "Demo listing only. Illustrative image and sample details. This vehicle is not for sale.",
        features: "Touchscreen infotainment, Reverse camera, Alloy wheels, Automatic climate control, Push button start",
        images: { create: { file, width: 539, height: 358 } },
        featured: true,
        insurance: "Comprehensive",
      },
    });
  }
  console.log(`Seeded ${demo.length} demo cars`);
}
await prisma.$disconnect();
