import { db, pool } from "../config/db.js";
import { categories } from "./schema/index.js";

const DEFAULT_STUDENT_CATEGORIES = [
  // Student Expenses
  { name: "Food & Mess", type: "expense", icon: "utensils", color: "#34D399" },
  { name: "Hostel & Rent", type: "expense", icon: "home", color: "#8B5CF6" },
  { name: "Books & Supplies", type: "expense", icon: "book-open", color: "#60A5FA" },
  { name: "Transit & Commute", type: "expense", icon: "bus", color: "#FBBF24" },
  { name: "Subscriptions", type: "expense", icon: "repeat", color: "#A78BFA" },
  { name: "Campus & Social", type: "expense", icon: "coffee", color: "#F472B6" },
  { name: "Utilities & Mobile", type: "expense", icon: "wifi", color: "#38BDF8" },
  { name: "Health & Personal", type: "expense", icon: "heart-pulse", color: "#FB7185" },
  // Student Income
  { name: "Family Allowance", type: "income", icon: "wallet", color: "#34D399" },
  { name: "Scholarship & Grant", type: "income", icon: "graduation-cap", color: "#8B5CF6" },
  { name: "Part-Time & Internship", type: "income", icon: "briefcase", color: "#60A5FA" },
  { name: "Freelance & Tutoring", type: "income", icon: "laptop", color: "#38BDF8" },
] as const;

export async function seedDefaultCategories() {
  for (const cat of DEFAULT_STUDENT_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        userId: null,
        name: cat.name,
        type: cat.type,
        icon: cat.icon,
        color: cat.color,
        isDefault: true,
      })
      .onConflictDoNothing();
  }
}

const isEntrypoint =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isEntrypoint) {
  seedDefaultCategories()
    .then(async () => {
      console.log("Seeded default student categories.");
      await pool.end();
    })
    .catch(async (error) => {
      console.error("Seed failed:", error);
      await pool.end();
      process.exitCode = 1;
    });
}
