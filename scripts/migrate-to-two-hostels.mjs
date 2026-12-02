import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Starting migration to 2 hostels: Boys Hostel and Girls Hostel...");

  // 1. Upsert Boys Hostel
  let boysHostel = await prisma.hostel.findFirst({
    where: { name: "Boys Hostel" },
  });
  if (!boysHostel) {
    boysHostel = await prisma.hostel.create({
      data: {
        name: "Boys Hostel",
        code: "BOYS",
        type: "BOYS",
        totalFloors: 4,
        description: "Boys Residence — Indian Institute Of Information Technology, Dharwad",
        isActive: true,
      },
    });
  }

  // 2. Upsert Girls Hostel
  let girlsHostel = await prisma.hostel.findFirst({
    where: { name: "Girls Hostel" },
  });
  if (!girlsHostel) {
    girlsHostel = await prisma.hostel.create({
      data: {
        name: "Girls Hostel",
        code: "GIRLS",
        type: "GIRLS",
        totalFloors: 4,
        description: "Girls Residence — Indian Institute Of Information Technology, Dharwad",
        isActive: true,
      },
    });
  }

  console.log(`✅ Target hostels: Boys (${boysHostel.id}), Girls (${girlsHostel.id})`);

  // 3. Find all existing hostels
  const allHostels = await prisma.hostel.findMany();
  const boysOldIds = allHostels
    .filter((h) => h.id !== boysHostel.id && h.id !== girlsHostel.id && (h.type === "BOYS" || h.name.toLowerCase().includes("boy") || h.name.includes("Aryabhata") || h.name.includes("Vindhya")))
    .map((h) => h.id);
  const girlsOldIds = allHostels
    .filter((h) => h.id !== boysHostel.id && h.id !== girlsHostel.id && (h.type === "GIRLS" || h.name.toLowerCase().includes("girl") || h.name.includes("Sarojini") || h.name.includes("Kalpana")))
    .map((h) => h.id);

  console.log("Old Boys Hostel IDs to migrate:", boysOldIds);
  console.log("Old Girls Hostel IDs to migrate:", girlsOldIds);

  // 4. Migrate StudentProfiles
  if (boysOldIds.length > 0) {
    await prisma.studentProfile.updateMany({
      where: { hostelId: { in: boysOldIds } },
      data: { hostelId: boysHostel.id, hostelType: "BOYS" },
    });
  }
  if (girlsOldIds.length > 0) {
    await prisma.studentProfile.updateMany({
      where: { hostelId: { in: girlsOldIds } },
      data: { hostelId: girlsHostel.id, hostelType: "GIRLS" },
    });
  }

  // 5. Migrate Complaints
  if (boysOldIds.length > 0) {
    await prisma.complaint.updateMany({
      where: { hostelId: { in: boysOldIds } },
      data: { hostelId: boysHostel.id, hostelNameSnapshot: "Boys Hostel" },
    });
  }
  if (girlsOldIds.length > 0) {
    await prisma.complaint.updateMany({
      where: { hostelId: { in: girlsOldIds } },
      data: { hostelId: girlsHostel.id, hostelNameSnapshot: "Girls Hostel" },
    });
  }

  // Clean any remaining complaint snapshots referencing blocks
  const allComplaints = await prisma.complaint.findMany({
    select: { id: true, hostelId: true, hostelNameSnapshot: true, floorSnapshot: true, roomSnapshot: true },
  });
  for (const c of allComplaints) {
    let newSnapshot = c.hostelId === boysHostel.id ? "Boys Hostel" : "Girls Hostel";
    let updatedRoom = c.roomSnapshot;
    if (updatedRoom && updatedRoom.toLowerCase().includes("block")) {
      updatedRoom = updatedRoom.replace(/block/gi, "").trim();
    }
    await prisma.complaint.update({
      where: { id: c.id },
      data: {
        hostelNameSnapshot: newSnapshot,
        roomSnapshot: updatedRoom,
      },
    });
  }

  // 6. Migrate Announcements
  if (boysOldIds.length > 0) {
    await prisma.announcement.updateMany({
      where: { hostelId: { in: boysOldIds } },
      data: { hostelId: boysHostel.id },
    });
  }
  if (girlsOldIds.length > 0) {
    await prisma.announcement.updateMany({
      where: { hostelId: { in: girlsOldIds } },
      data: { hostelId: girlsHostel.id },
    });
  }

  // 7. Migrate Feedback
  if (boysOldIds.length > 0) {
    await prisma.feedback.updateMany({
      where: { hostelId: { in: boysOldIds } },
      data: { hostelId: boysHostel.id },
    });
  }
  if (girlsOldIds.length > 0) {
    await prisma.feedback.updateMany({
      where: { hostelId: { in: girlsOldIds } },
      data: { hostelId: girlsHostel.id },
    });
  }

  // 8. Migrate ManagementRoster
  if (boysOldIds.length > 0) {
    await prisma.managementRoster.updateMany({
      where: { hostelId: { in: boysOldIds } },
      data: { hostelId: boysHostel.id },
    });
  }
  if (girlsOldIds.length > 0) {
    await prisma.managementRoster.updateMany({
      where: { hostelId: { in: girlsOldIds } },
      data: { hostelId: girlsHostel.id },
    });
  }

  // 9. Clean up HostelRooms of old hostels and seed standard rooms for Boys & Girls Hostels
  const oldHostelIds = [...boysOldIds, ...girlsOldIds];
  if (oldHostelIds.length > 0) {
    await prisma.hostelRoom.deleteMany({
      where: { hostelId: { in: oldHostelIds } },
    });
  }

  // Ensure rooms exist in Boys and Girls Hostels
  const targetHostels = [boysHostel, girlsHostel];
  for (const h of targetHostels) {
    const floors = ["Ground Floor", "1st Floor", "2nd Floor", "3rd Floor"];
    for (let f = 0; f < floors.length; f++) {
      const floorName = floors[f];
      const prefix = f === 0 ? "G" : String(f);
      for (let r = 1; r <= 15; r++) {
        const roomNumber = `${prefix}-${String(r).padStart(2, "0")}`;
        await prisma.hostelRoom.upsert({
          where: {
            hostelId_roomNumber: {
              hostelId: h.id,
              roomNumber,
            },
          },
          update: {},
          create: {
            hostelId: h.id,
            floorNumber: floorName,
            roomNumber,
            capacity: 2,
          },
        });
      }
    }
  }

  // 10. Delete old WardenHostelAssignment records and old hostels
  if (oldHostelIds.length > 0) {
    await prisma.wardenHostelAssignment.deleteMany({
      where: { hostelId: { in: oldHostelIds } },
    });
    await prisma.hostel.deleteMany({
      where: { id: { in: oldHostelIds } },
    });
  }

  // 11. Assign all active wardens and admins to BOTH Boys Hostel and Girls Hostel
  const wardensAndAdmins = await prisma.user.findMany({
    where: { role: { in: ["WARDEN", "ADMIN"] } },
  });

  for (const u of wardensAndAdmins) {
    for (const h of [boysHostel, girlsHostel]) {
      await prisma.wardenHostelAssignment.upsert({
        where: {
          wardenId_hostelId: {
            wardenId: u.id,
            hostelId: h.id,
          },
        },
        update: {},
        create: {
          wardenId: u.id,
          hostelId: h.id,
        },
      });
    }
  }

  // 12. Verification check
  const finalHostels = await prisma.hostel.findMany();
  console.log("🎉 Final Hostels in database:");
  console.log(finalHostels.map((h) => ({ id: h.id, name: h.name, code: h.code, type: h.type })));

  const finalComplaintsCount = await prisma.complaint.count();
  console.log(`Total complaints preserved: ${finalComplaintsCount}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
