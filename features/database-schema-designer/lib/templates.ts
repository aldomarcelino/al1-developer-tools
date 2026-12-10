import { z } from "zod";
import { parseDbml } from "./dbml.ts";
import { autoLayoutTables } from "./layout.ts";
import type { DatabaseDialect, SchemaProject } from "./types.ts";

export interface SchemaTemplate {
  id: string;
  name: string;
  description: string;
  complexity: "Starter" | "Intermediate" | "Advanced";
  tableCount: number;
  accent: "lime" | "orange" | "lilac" | "green" | "pink";
  build: () => SchemaProject;
}

function buildFromDbml(
  id: string,
  name: string,
  dialect: DatabaseDialect,
  dbml: string
): SchemaProject {
  const parsed = parseDbml(dbml);
  return {
    version: 1,
    id: `proj-${id}-${Date.now()}`,
    name,
    dialect,
    updatedAt: Date.now(),
    tables: autoLayoutTables(parsed.tables, parsed.relationships, "detailed"),
    relationships: parsed.relationships,
    groups: parsed.groups,
    viewport: { x: 40, y: 40, zoom: 0.9 },
    displayMode: "detailed",
  };
}

export const SCHEMA_TEMPLATES: SchemaTemplate[] = [
  {
    id: "blank",
    name: "Blank Project",
    description: "Start from scratch with an empty PostgreSQL canvas.",
    complexity: "Starter",
    tableCount: 0,
    accent: "lime",
    build: () => ({
      version: 1,
      id: `proj-blank-${Date.now()}`,
      name: "Untitled Schema",
      dialect: "postgresql",
      updatedAt: Date.now(),
      tables: [],
      relationships: [],
      groups: [],
      viewport: { x: 60, y: 60, zoom: 1 },
      displayMode: "detailed",
    }),
  },
  {
    id: "auth",
    name: "User Authentication",
    description: "Users, sessions, OAuth accounts, password resets, and roles.",
    complexity: "Starter",
    tableCount: 4,
    accent: "orange",
    build: () =>
      buildFromDbml(
        "auth",
        "User Authentication",
        "postgresql",
        `
Table users {
  id uuid [pk, default: \`gen_random_uuid()\`]
  email varchar(255) [unique, not null]
  password_hash text [not null]
  full_name varchar(120) [not null]
  is_verified boolean [not null, default: \`false\`]
  created_at timestamptz [not null, default: \`now()\`]
}

Table roles {
  id integer [pk, increment]
  name varchar(60) [unique, not null]
}

Table user_roles {
  user_id uuid [pk, ref: > users.id]
  role_id integer [pk, ref: > roles.id]
}

Table sessions {
  id uuid [pk, default: \`gen_random_uuid()\`]
  user_id uuid [not null, ref: > users.id]
  token_hash text [unique, not null]
  expires_at timestamptz [not null]
  created_at timestamptz [not null, default: \`now()\`]
}
`
      ),
  },
  {
    id: "ecommerce",
    name: "E-Commerce Store",
    description: "Customers, products, categories, orders, order items, and payments.",
    complexity: "Intermediate",
    tableCount: 6,
    accent: "lime",
    build: () =>
      buildFromDbml(
        "ecommerce",
        "E-Commerce Store",
        "postgresql",
        `
Table customers {
  id bigint [pk, increment]
  email varchar(255) [unique, not null]
  full_name varchar(140) [not null]
  created_at timestamptz [not null, default: \`now()\`]
}

Table categories {
  id integer [pk, increment]
  name varchar(100) [not null]
  slug varchar(120) [unique, not null]
}

Table products {
  id bigint [pk, increment]
  category_id integer [not null, ref: > categories.id]
  sku varchar(64) [unique, not null]
  name varchar(180) [not null]
  price numeric(12,2) [not null]
  stock integer [not null, default: \`0\`]
}

Table orders {
  id bigint [pk, increment]
  customer_id bigint [not null, ref: > customers.id]
  status varchar(32) [not null, default: \`'pending'\`]
  total_amount numeric(12,2) [not null]
  created_at timestamptz [not null, default: \`now()\`]
}

Table order_items {
  id bigint [pk, increment]
  order_id bigint [not null, ref: > orders.id]
  product_id bigint [not null, ref: > products.id]
  quantity integer [not null]
  unit_price numeric(12,2) [not null]
}

Table payments {
  id bigint [pk, increment]
  order_id bigint [unique, not null, ref: - orders.id]
  provider varchar(40) [not null]
  paid_at timestamptz
  amount numeric(12,2) [not null]
}
`
      ),
  },
  {
    id: "blog-cms",
    name: "Blog & CMS",
    description: "Authors, posts, tags, post_tags junction, and nested comments.",
    complexity: "Starter",
    tableCount: 5,
    accent: "lilac",
    build: () =>
      buildFromDbml(
        "blog",
        "Blog & CMS",
        "postgresql",
        `
Table authors {
  id integer [pk, increment]
  username varchar(60) [unique, not null]
  display_name varchar(120) [not null]
  bio text
}

Table posts {
  id bigint [pk, increment]
  author_id integer [not null, ref: > authors.id]
  title varchar(200) [not null]
  slug varchar(220) [unique, not null]
  body text [not null]
  published_at timestamptz
}

Table tags {
  id integer [pk, increment]
  name varchar(60) [unique, not null]
}

Table post_tags {
  post_id bigint [pk, ref: > posts.id]
  tag_id integer [pk, ref: > tags.id]
}

Table comments {
  id bigint [pk, increment]
  post_id bigint [not null, ref: > posts.id]
  parent_id bigint [ref: > comments.id]
  author_name varchar(100) [not null]
  content text [not null]
  created_at timestamptz [not null, default: \`now()\`]
}
`
      ),
  },
  {
    id: "university",
    name: "University Management",
    description: "Departments, students, instructors, courses, and enrollments.",
    complexity: "Intermediate",
    tableCount: 5,
    accent: "green",
    build: () =>
      buildFromDbml(
        "university",
        "University Management",
        "postgresql",
        `
Table departments {
  id integer [pk, increment]
  code varchar(16) [unique, not null]
  name varchar(140) [not null]
}

Table students {
  id bigint [pk, increment]
  department_id integer [not null, ref: > departments.id]
  nim varchar(32) [unique, not null]
  full_name varchar(140) [not null]
  enrollment_year integer [not null]
}

Table instructors {
  id bigint [pk, increment]
  department_id integer [not null, ref: > departments.id]
  full_name varchar(140) [not null]
  email varchar(180) [unique, not null]
}

Table courses {
  id bigint [pk, increment]
  department_id integer [not null, ref: > departments.id]
  instructor_id bigint [not null, ref: > instructors.id]
  code varchar(20) [unique, not null]
  title varchar(180) [not null]
  credits smallint [not null]
}

Table enrollments {
  student_id bigint [pk, ref: > students.id]
  course_id bigint [pk, ref: > courses.id]
  semester varchar(20) [not null]
  grade varchar(4)
}
`
      ),
  },
  {
    id: "library",
    name: "Library Management",
    description: "Books, authors, members, copies, and borrowing loans.",
    complexity: "Starter",
    tableCount: 5,
    accent: "pink",
    build: () =>
      buildFromDbml(
        "library",
        "Library Management",
        "postgresql",
        `
Table books {
  id bigint [pk, increment]
  isbn varchar(20) [unique, not null]
  title varchar(220) [not null]
  published_year integer
}

Table members {
  id bigint [pk, increment]
  card_number varchar(32) [unique, not null]
  full_name varchar(140) [not null]
  email varchar(180) [unique, not null]
}

Table book_copies {
  id bigint [pk, increment]
  book_id bigint [not null, ref: > books.id]
  barcode varchar(40) [unique, not null]
  status varchar(24) [not null, default: \`'available'\`]
}

Table loans {
  id bigint [pk, increment]
  copy_id bigint [not null, ref: > book_copies.id]
  member_id bigint [not null, ref: > members.id]
  borrowed_at date [not null]
  due_at date [not null]
  returned_at date
}
`
      ),
  },
  {
    id: "inventory",
    name: "Inventory Management",
    description: "Warehouses, suppliers, items, stock levels, and movements.",
    complexity: "Intermediate",
    tableCount: 5,
    accent: "orange",
    build: () =>
      buildFromDbml(
        "inventory",
        "Inventory Management",
        "postgresql",
        `
Table warehouses {
  id integer [pk, increment]
  code varchar(24) [unique, not null]
  name varchar(140) [not null]
  city varchar(100)
}

Table suppliers {
  id integer [pk, increment]
  name varchar(160) [not null]
  contact_email varchar(180)
}

Table items {
  id bigint [pk, increment]
  supplier_id integer [ref: > suppliers.id]
  sku varchar(64) [unique, not null]
  name varchar(180) [not null]
  reorder_level integer [not null, default: \`10\`]
}

Table stock_levels {
  warehouse_id integer [pk, ref: > warehouses.id]
  item_id bigint [pk, ref: > items.id]
  quantity integer [not null, default: \`0\`]
}

Table stock_movements {
  id bigint [pk, increment]
  warehouse_id integer [not null, ref: > warehouses.id]
  item_id bigint [not null, ref: > items.id]
  delta integer [not null]
  reason varchar(80) [not null]
  created_at timestamptz [not null, default: \`now()\`]
}
`
      ),
  },
  {
    id: "job-tracker",
    name: "Job Application Tracker",
    description: "Companies, job applications, interviews, and follow-up notes.",
    complexity: "Starter",
    tableCount: 4,
    accent: "lime",
    build: () =>
      buildFromDbml(
        "job-tracker",
        "Job Application Tracker",
        "postgresql",
        `
Table companies {
  id bigint [pk, increment]
  name varchar(160) [not null]
  website varchar(255)
  industry varchar(100)
}

Table applications {
  id bigint [pk, increment]
  company_id bigint [not null, ref: > companies.id]
  role_title varchar(160) [not null]
  stage varchar(40) [not null, default: \`'applied'\`]
  applied_date date [not null]
  salary_min integer
  salary_max integer
}

Table interviews {
  id bigint [pk, increment]
  application_id bigint [not null, ref: > applications.id]
  round_name varchar(100) [not null]
  scheduled_at timestamptz [not null]
  outcome varchar(40)
}

Table notes {
  id bigint [pk, increment]
  application_id bigint [not null, ref: > applications.id]
  body text [not null]
  created_at timestamptz [not null, default: \`now()\`]
}
`
      ),
  },
  {
    id: "personal-finance",
    name: "Personal Finance Tracker",
    description: "Accounts, categories, transactions, and monthly budgets.",
    complexity: "Starter",
    tableCount: 4,
    accent: "green",
    build: () =>
      buildFromDbml(
        "finance",
        "Personal Finance Tracker",
        "postgresql",
        `
Table accounts {
  id integer [pk, increment]
  name varchar(100) [not null]
  type varchar(32) [not null]
  currency varchar(8) [not null, default: \`'IDR'\`]
  balance numeric(14,2) [not null, default: \`0\`]
}

Table categories {
  id integer [pk, increment]
  name varchar(80) [not null]
  kind varchar(16) [not null]
}

Table transactions {
  id bigint [pk, increment]
  account_id integer [not null, ref: > accounts.id]
  category_id integer [not null, ref: > categories.id]
  amount numeric(14,2) [not null]
  occurred_on date [not null]
  memo text
}

Table budgets {
  id integer [pk, increment]
  category_id integer [not null, ref: > categories.id]
  month_key varchar(7) [not null]
  limit_amount numeric(14,2) [not null]
}
`
      ),
  },
  {
    id: "saas-multitenant",
    name: "SaaS Multi-Tenant",
    description: "Organizations, users, memberships, subscriptions, and projects.",
    complexity: "Advanced",
    tableCount: 5,
    accent: "lilac",
    build: () =>
      buildFromDbml(
        "saas",
        "SaaS Multi-Tenant",
        "postgresql",
        `
Table organizations {
  id uuid [pk, default: \`gen_random_uuid()\`]
  slug varchar(80) [unique, not null]
  name varchar(160) [not null]
  created_at timestamptz [not null, default: \`now()\`]
}

Table users {
  id uuid [pk, default: \`gen_random_uuid()\`]
  email varchar(255) [unique, not null]
  full_name varchar(140) [not null]
}

Table memberships {
  organization_id uuid [pk, ref: > organizations.id]
  user_id uuid [pk, ref: > users.id]
  role varchar(32) [not null, default: \`'member'\`]
}

Table subscriptions {
  id uuid [pk, default: \`gen_random_uuid()\`]
  organization_id uuid [unique, not null, ref: - organizations.id]
  plan_code varchar(40) [not null]
  status varchar(32) [not null]
  renews_at timestamptz
}

Table projects {
  id uuid [pk, default: \`gen_random_uuid()\`]
  organization_id uuid [not null, ref: > organizations.id]
  name varchar(140) [not null]
  created_by uuid [not null, ref: > users.id]
}
`
      ),
  },
  {
    id: "booking",
    name: "Booking & Reservation",
    description: "Resources, guests, time slots, bookings, and invoices.",
    complexity: "Intermediate",
    tableCount: 4,
    accent: "pink",
    build: () =>
      buildFromDbml(
        "booking",
        "Booking & Reservation",
        "postgresql",
        `
Table resources {
  id integer [pk, increment]
  name varchar(140) [not null]
  capacity integer [not null]
  hourly_rate numeric(10,2) [not null]
}

Table guests {
  id bigint [pk, increment]
  full_name varchar(140) [not null]
  email varchar(180) [unique, not null]
  phone varchar(32)
}

Table bookings {
  id bigint [pk, increment]
  resource_id integer [not null, ref: > resources.id]
  guest_id bigint [not null, ref: > guests.id]
  start_at timestamptz [not null]
  end_at timestamptz [not null]
  status varchar(24) [not null, default: \`'confirmed'\`]
}

Table invoices {
  id bigint [pk, increment]
  booking_id bigint [unique, not null, ref: - bookings.id]
  total_amount numeric(10,2) [not null]
  issued_at timestamptz [not null, default: \`now()\`]
}
`
      ),
  },
  {
    id: "social-media",
    name: "Social Media App",
    description: "Profiles, posts, likes, follows (self-referencing), and comments.",
    complexity: "Intermediate",
    tableCount: 5,
    accent: "orange",
    build: () =>
      buildFromDbml(
        "social",
        "Social Media App",
        "postgresql",
        `
Table profiles {
  id uuid [pk, default: \`gen_random_uuid()\`]
  handle varchar(40) [unique, not null]
  display_name varchar(100) [not null]
  bio text
}

Table posts {
  id bigint [pk, increment]
  author_id uuid [not null, ref: > profiles.id]
  caption text [not null]
  media_url text
  created_at timestamptz [not null, default: \`now()\`]
}

Table likes {
  profile_id uuid [pk, ref: > profiles.id]
  post_id bigint [pk, ref: > posts.id]
  created_at timestamptz [not null, default: \`now()\`]
}

Table follows {
  follower_id uuid [pk, ref: > profiles.id]
  following_id uuid [pk, ref: > profiles.id]
  created_at timestamptz [not null, default: \`now()\`]
}

Table comments {
  id bigint [pk, increment]
  post_id bigint [not null, ref: > posts.id]
  author_id uuid [not null, ref: > profiles.id]
  body text [not null]
}
`
      ),
  },
];

export class SchemaHistory {
  private past: SchemaProject[] = [];
  private future: SchemaProject[] = [];
  private limit: number;

  constructor(limit = 50) {
    this.limit = limit;
  }

  push(snapshot: SchemaProject) {
    this.past.push(structuredClone(snapshot));
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(current: SchemaProject): SchemaProject | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(structuredClone(current));
    return prev;
  }

  redo(current: SchemaProject): SchemaProject | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(structuredClone(current));
    return next;
  }
}

const projectSchemaZ = z.object({
  version: z.literal(1),
  id: z.string(),
  name: z.string(),
  dialect: z.enum(["postgresql", "mysql", "sqlite", "mssql"]),
  updatedAt: z.number(),
  tables: z.array(z.any()),
  relationships: z.array(z.any()),
  groups: z.array(z.any()).optional().default([]),
  viewport: z
    .object({ x: z.number(), y: z.number(), zoom: z.number() })
    .optional()
    .default({ x: 40, y: 40, zoom: 1 }),
  displayMode: z.enum(["detailed", "compact", "overview"]).optional().default("detailed"),
});

export function serializeSchemaProject(project: SchemaProject): string {
  return JSON.stringify(project, null, 2);
}

export function parseSchemaProject(raw: string): SchemaProject | null {
  try {
    const parsed = JSON.parse(raw);
    const result = projectSchemaZ.safeParse(parsed);
    if (!result.success) return null;
    return result.data as SchemaProject;
  } catch {
    return null;
  }
}
