import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });

const prisma = new PrismaClient();
const demoPassword = "GatherDemo2026!";

const eventTemplates = [
  ["LIVE-JAZZ-01", "Jazz Under the Stars", "Riverside Amphitheatre", "Concert", 3, 54.5],
  ["TECH-SUMMIT-01", "Future of Technology Summit", "Grand Convention Centre", "Conference", 5, 125],
  ["CITY-MARATHON-01", "City Lights Marathon", "Central Park Grounds", "Sports", 7, 38],
  ["ORCHESTRA-01", "Symphony by Candlelight", "Old Town Concert Hall", "Concert", 9, 72],
  ["FOOD-FEST-01", "Taste of the World Festival", "Harbour Market Square", "Festival", 12, 24.5],
  ["FOOTBALL-01", "United vs City", "Northside Stadium", "Sports", 14, 89],
  ["DESIGN-WEEK-01", "Design Week: New Perspectives", "Modern Art Museum", "Conference", 16, 64],
  ["COMEDY-01", "Friday Night Comedy Live", "The Lantern Theatre", "Theatre", 19, 32],
  ["INDIE-FEST-01", "Indie Sounds Festival", "Meadowlands Park", "Concert", 22, 58],
  ["STARTUP-EXPO-01", "Startup Expo 2027", "Innovation Campus", "Conference", 25, 45],
  ["BASKETBALL-01", "Championship Basketball Finals", "Metro Arena", "Sports", 28, 96],
  ["DANCE-GALA-01", "International Dance Gala", "Civic Performing Arts Centre", "Theatre", 32, 51],
] as const;

const demoUsers = [
  { name: "Ava Chen", email: "ava@demo.example" },
  { name: "Noah Martin", email: "noah@demo.example" },
  { name: "Maya Patel", email: "maya@demo.example" },
] as const;

async function seed() {
  const users = await Promise.all(demoUsers.map(async ({ name, email }) => {
    const passwordHash = await bcrypt.hash(demoPassword, 12);
    return prisma.user.upsert({
      where: { email },
      create: { name, email, passwordHash, role: "USER" },
      update: { name, passwordHash },
    });
  }));

  const events = await Promise.all(eventTemplates.map(([code, name, venue, category, daysFromNow, ticketPrice]) => {
    const startsAt = new Date();
    startsAt.setUTCDate(startsAt.getUTCDate() + daysFromNow);
    startsAt.setUTCHours(19, 0, 0, 0);
    return prisma.event.upsert({
      where: { code },
      create: { code, name, venue, category, startsAt, ticketPrice, availableSeats: 80 },
      update: {},
    });
  }));

  const selections = [
    [0, 0, 2], [0, 3, 1], [0, 6, 3],
    [1, 1, 1], [1, 4, 2], [1, 7, 2],
    [2, 2, 2], [2, 5, 3], [2, 8, 1],
  ] as const;

  for (const [userIndex, eventIndex, tickets] of selections) {
    const user = users[userIndex];
    const event = events[eventIndex];
    const bookingId = `demo-booking-${userIndex + 1}-${eventIndex + 1}`;
    await prisma.$transaction(async (transaction) => {
      const existing = await transaction.booking.findUnique({ where: { id: bookingId } });
      if (existing) return;
      const seatUpdate = await transaction.event.updateMany({
        where: { id: event.id, availableSeats: { gte: tickets }, startsAt: { gt: new Date() }, deletedAt: null },
        data: { availableSeats: { decrement: tickets } },
      });
      if (seatUpdate.count !== 1) throw new Error(`Unable to reserve demo seats for ${event.code}`);
      await transaction.booking.create({
        data: {
          id: bookingId,
          userId: user.id,
          eventId: event.id,
          tickets,
          ticketPriceAtBooking: event.ticketPrice,
          totalPrice: Number(event.ticketPrice) * tickets,
        },
      });
    });
  }

  console.log(`Seeded ${events.length} events, ${users.length} demo users, and ${selections.length} bookings.`);
  console.log(`Demo password for ${demoUsers.map(({ email }) => email).join(", ")}: ${demoPassword}`);
}

seed()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
