import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding HostelCare initial database records...");

  // 1. Seed Hostels (Only 2 Hostels: Boys Hostel and Girls Hostel - no blocks)
  const hostelsData = [
    {
      name: "Boys Hostel",
      code: "BOYS",
      type: "BOYS",
      totalFloors: 4,
      description: "Boys Residence — Indian Institute Of Information Technology, Dharwad",
    },
    {
      name: "Girls Hostel",
      code: "GIRLS",
      type: "GIRLS",
      totalFloors: 4,
      description: "Girls Residence — Indian Institute Of Information Technology, Dharwad",
    },
  ];

  const createdHostels = [];
  for (const h of hostelsData) {
    const hostel = await prisma.hostel.upsert({
      where: { code: h.code },
      update: {},
      create: h,
    });
    createdHostels.push(hostel);
  }

  // Seed sample rooms for each hostel (Ground Floor G-001..G-015, 1st Floor 101..115, 2nd Floor A-201..A-215, etc.)
  for (const hostel of createdHostels) {
    const floors = ["Ground Floor", "1st Floor", "2nd Floor", "3rd Floor"];
    for (let f = 0; f < floors.length; f++) {
      const floorName = floors[f];
      const prefix = f === 0 ? "G" : f === 1 ? "1" : f === 2 ? "A-2" : "B-3";
      for (let r = 1; r <= 8; r++) {
        const roomNumber = `${prefix}-${String(r).padStart(2, "0")}`;
        await prisma.hostelRoom.upsert({
          where: {
            hostelId_roomNumber: {
              hostelId: hostel.id,
              roomNumber,
            },
          },
          update: {},
          create: {
            hostelId: hostel.id,
            floorNumber: floorName,
            roomNumber,
            capacity: 2,
          },
        });
      }
    }
  }

  // Standard password for initial seeded test credentials
  const defaultPasswordHash = await bcrypt.hash("Campus@2026Secure", 10);

  // 2. Provision Initial Wardens
  const warden1 = await prisma.user.upsert({
    where: { email: "warden.aryabhata@campus.edu" },
    update: {},
    create: {
      email: "warden.aryabhata@campus.edu",
      fullName: "Dr. R. K. Sharma",
      passwordHash: defaultPasswordHash,
      role: "WARDEN",
      isEmailVerified: true,
    },
  });

  const aryabhataHostel = createdHostels.find((h) => h.code === "BOYS-ARYABHATA");
  if (aryabhataHostel) {
    await prisma.wardenHostelAssignment.upsert({
      where: {
        wardenId_hostelId: {
          wardenId: warden1.id,
          hostelId: aryabhataHostel.id,
        },
      },
      update: {},
      create: {
        wardenId: warden1.id,
        hostelId: aryabhataHostel.id,
      },
    });
  }

  const warden2 = await prisma.user.upsert({
    where: { email: "warden.sarojini@campus.edu" },
    update: {},
    create: {
      email: "warden.sarojini@campus.edu",
      fullName: "Dr. Meenakshi Sundaram",
      passwordHash: defaultPasswordHash,
      role: "WARDEN",
      isEmailVerified: true,
    },
  });

  const sarojiniHostel = createdHostels.find((h) => h.code === "GIRLS-SAROJINI");
  if (sarojiniHostel) {
    await prisma.wardenHostelAssignment.upsert({
      where: {
        wardenId_hostelId: {
          wardenId: warden2.id,
          hostelId: sarojiniHostel.id,
        },
      },
      update: {},
      create: {
        wardenId: warden2.id,
        hostelId: sarojiniHostel.id,
      },
    });
  }

  // 3. Provision Initial Technicians
  const technicians = [
    {
      email: "tech.electric@campus.edu",
      fullName: "Rajesh Kumar",
      specialization: "ELECTRICITY",
      phone: "Intercom Ext: 341",
    },
    {
      email: "tech.plumbing@campus.edu",
      fullName: "Suresh Verma",
      specialization: "PLUMBING",
      phone: "Intercom Ext: 342",
    },
    {
      email: "tech.network@campus.edu",
      fullName: "Amit Patel",
      specialization: "INTERNET",
      phone: "Intercom Ext: 343",
    },
  ];

  for (const t of technicians) {
    const techUser = await prisma.user.upsert({
      where: { email: t.email },
      update: {},
      create: {
        email: t.email,
        fullName: t.fullName,
        passwordHash: defaultPasswordHash,
        role: "TECHNICIAN",
        isEmailVerified: true,
      },
    });

    await prisma.technicianProfile.upsert({
      where: { userId: techUser.id },
      update: {},
      create: {
        userId: techUser.id,
        specialization: t.specialization,
        phone: t.phone,
        isAvailable: true,
      },
    });
  }

  // 4. Provision Demo Student Account
  const studentUser = await prisma.user.upsert({
    where: { email: "student.priya@campus.edu" },
    update: {},
    create: {
      email: "student.priya@campus.edu",
      fullName: "Priya Sharma",
      passwordHash: defaultPasswordHash,
      role: "STUDENT",
      isEmailVerified: true,
    },
  });

  if (sarojiniHostel) {
    await prisma.studentProfile.upsert({
      where: { userId: studentUser.id },
      update: {},
      create: {
        userId: studentUser.id,
        rollNumber: "2023CS0142",
        hostelType: "GIRLS",
        hostelId: sarojiniHostel.id,
        floorNumber: "2nd Floor",
        roomNumber: "A-204",
        mobileNumber: "Intercom 204",
      },
    });

    // Create a few initial complaints for student dashboard verification
    const sampleComplaints = [
      {
        complaintNumber: "HC-2026-0001",
        title: "Ceiling fan regulator not functioning",
        description: "The speed regulator for the ceiling fan is stuck on maximum speed and sparks occasionally when turned.",
        category: "ELECTRICITY",
        urgency: "HIGH",
        status: "SUBMITTED",
        locationType: "ROOM",
        hostelId: sarojiniHostel.id,
        hostelNameSnapshot: sarojiniHostel.name,
        floorSnapshot: "2nd Floor",
        roomSnapshot: "A-204",
      },
      {
        complaintNumber: "HC-2026-0002",
        title: "Washroom tap dripping continuously",
        description: "The cold water tap at the common washroom basin is leaking a steady stream of water.",
        category: "PLUMBING",
        urgency: "NORMAL",
        status: "ASSIGNED",
        locationType: "SHARED",
        hostelId: sarojiniHostel.id,
        hostelNameSnapshot: sarojiniHostel.name,
        floorSnapshot: "2nd Floor",
        roomSnapshot: null,
        sharedAreaDetails: "2nd Floor West Wing Common Washroom",
        assignedWardenId: warden2.id,
      },
      {
        complaintNumber: "HC-2026-0003",
        title: "Hostel Wi-Fi access point intermittent disconnections",
        description: "Wi-Fi signal drops every 10-15 minutes in room A-204; gateway ping shows 60% packet loss.",
        category: "INTERNET",
        urgency: "NORMAL",
        status: "IN_PROGRESS",
        locationType: "ROOM",
        hostelId: sarojiniHostel.id,
        hostelNameSnapshot: sarojiniHostel.name,
        floorSnapshot: "2nd Floor",
        roomSnapshot: "A-204",
        assignedWardenId: warden2.id,
      },
      {
        complaintNumber: "HC-2026-0004",
        title: "Study chair armrest broken",
        description: "The right armrest screw has sheared off making the study desk chair unstable.",
        category: "ROOM_FACILITIES",
        urgency: "LOW",
        status: "RESOLVED",
        locationType: "ROOM",
        hostelId: sarojiniHostel.id,
        hostelNameSnapshot: sarojiniHostel.name,
        floorSnapshot: "2nd Floor",
        roomSnapshot: "A-204",
        isAwaitingVerification: true,
      },
    ];

    for (const c of sampleComplaints) {
      const existing = await prisma.complaint.findUnique({
        where: { complaintNumber: c.complaintNumber },
      });
      if (!existing) {
        const createdComplaint = await prisma.complaint.create({
          data: {
            ...c,
            studentId: studentUser.id,
          },
        });

        // Add initial status history record
        await prisma.statusHistory.create({
          data: {
            complaintId: createdComplaint.id,
            changedById: studentUser.id,
            previousStatus: "SUBMITTED",
            newStatus: c.status,
            remarks: "Initial record created during complaint setup",
          },
        });
      }
    }
  }

  console.log("✅ Seeding completed successfully!");
  console.log("Demo Credentials:");
  console.log("  Student:    student.priya@campus.edu   / Campus@2026Secure (Roll: 2023CS0142)");
  console.log("  Warden:     warden.sarojini@campus.edu / Campus@2026Secure (Sarojini Naidu Hall)");
  console.log("  Warden:     warden.aryabhata@campus.edu / Campus@2026Secure (Aryabhata Block)");
  console.log("  Technician: tech.electric@campus.edu   / Campus@2026Secure (Electricity)");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
