/**
 * Load a demo account with six months of realistic cost history, so the dashboard
 * has something to show straight away. Only the demo user's own data is replaced;
 * nothing else in the database is touched.
 *
 *   npm run seed
 *   -> log in as demo@cloudledger.dev / demo1234
 *
 * Cost arrays are the last six months, oldest first, ending with the current month.
 * `null` means the resource did not exist yet that month.
 */
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { config } from '../src/config/env.js';
import { CostEntry, Project, Resource, User } from '../src/models/index.js';
import { toCents } from '../src/utils/money.js';
import { currentMonth, monthRange } from '../src/utils/month.js';

const DEMO_USER = { name: 'Demo User', email: 'demo@cloudledger.dev', password: 'demo1234' };

// prettier-ignore
const PROJECTS = [
  {
    name: 'Storefront',
    description: 'Customer-facing e-commerce site and its APIs.',
    monthlyBudget: 2000,
    alertThreshold: 80,
    resources: [
      ['web-api', 'aws', 'compute', 'EC2 (3x t3.large)', 'us-east-1', 'production', 'active',
        [548.2, 561.7, 572.4, 590.1, 604.8, 618.3]],
      ['orders-db', 'aws', 'database', 'RDS PostgreSQL db.r6g.large', 'us-east-1', 'production', 'active',
        [462.0, 462.0, 471.5, 471.5, 478.9, 483.2]],
      ['assets-bucket', 'aws', 'storage', 'S3 Standard', 'us-east-1', 'production', 'active',
        [71.4, 76.9, 81.2, 86.7, 92.3, 97.8]],
      ['cdn', 'aws', 'networking', 'CloudFront', 'global', 'production', 'active',
        [118.6, 124.3, 131.9, 127.4, 138.2, 141.7]],
      // Doubles this month: shows up as a cost spike.
      ['search-cluster', 'aws', 'analytics', 'OpenSearch Service', 'us-east-1', 'production', 'active',
        [null, null, 188.4, 196.2, 204.7, 412.9]],
      // Stopped, but its volumes still bill: shows up as idle spend.
      ['staging-api', 'aws', 'compute', 'EC2 t3.medium', 'us-east-1', 'staging', 'stopped',
        [84.1, 86.3, 85.7, 88.2, 61.4, 37.6]],
    ],
  },
  {
    name: 'Analytics Pipeline',
    description: 'Event ingestion, ETL and the BigQuery warehouse.',
    monthlyBudget: 1500,
    alertThreshold: 85,
    resources: [
      ['bigquery-warehouse', 'gcp', 'analytics', 'BigQuery (on-demand)', 'us-central1', 'production', 'active',
        [612.5, 655.1, 701.8, 748.3, 802.6, 911.4]],
      ['etl-workers', 'gcp', 'compute', 'Compute Engine n2-standard-4', 'us-central1', 'production', 'active',
        [352.9, 352.9, 366.2, 371.8, 379.4, 384.1]],
      ['raw-events', 'gcp', 'storage', 'Cloud Storage', 'us-central1', 'production', 'active',
        [118.2, 127.5, 138.1, 146.9, 155.3, 164.8]],
      ['pubsub-ingest', 'gcp', 'serverless', 'Pub/Sub', 'us-central1', 'production', 'active',
        [58.4, 61.2, 66.8, 69.1, 72.5, 78.3]],
      ['dev-notebooks', 'gcp', 'analytics', 'Vertex AI Workbench', 'us-central1', 'development', 'active',
        [41.2, 38.7, 44.9, 47.3, 45.8, 52.6]],
    ],
  },
  {
    name: 'Internal Tools',
    description: 'Wiki, CI runners and backups.',
    monthlyBudget: 400,
    alertThreshold: 75,
    resources: [
      ['wiki-vm', 'azure', 'compute', 'Virtual Machine B2s', 'centralindia', 'production', 'active',
        [68.4, 68.4, 70.1, 70.1, 70.1, 71.6]],
      ['ci-runners', 'digitalocean', 'compute', 'Droplets (4x 4GB)', 'blr1', 'production', 'active',
        [96, 96, 96, 120, 120, 120]],
      ['backup-storage', 'azure', 'storage', 'Blob Storage (Cool)', 'centralindia', 'production', 'active',
        [18.9, 21.4, 23.8, 25.6, 27.9, 30.2]],
      // Terminated three months ago, but its managed disk was never deleted.
      ['old-jenkins', 'azure', 'compute', 'Virtual Machine D2s v3', 'centralindia', 'production', 'terminated',
        [92.7, 92.7, 92.7, 24.3, 24.3, 24.3]],
    ],
  },
  {
    name: 'Marketing Site',
    description: 'Landing pages and lead capture. No budget set yet.',
    monthlyBudget: 0,
    resources: [
      ['landing-page', 'other', 'serverless', 'Netlify Pro', 'global', 'production', 'active',
        [19, 19, 19, 19, 19, 19]],
      ['leads-db', 'digitalocean', 'database', 'Managed PostgreSQL', 'blr1', 'production', 'active',
        [15, 15, 15, 15, 15, 15]],
    ],
  },
];

async function removeExistingDemoUser() {
  const existing = await User.findOne({ email: DEMO_USER.email });
  if (!existing) return;
  await CostEntry.deleteMany({ owner: existing._id });
  await Resource.deleteMany({ owner: existing._id });
  await Project.deleteMany({ owner: existing._id });
  await existing.deleteOne();
}

async function seed() {
  await connectDB(config.mongoUri);
  await removeExistingDemoUser();

  const user = await User.create({
    name: DEMO_USER.name,
    email: DEMO_USER.email,
    passwordHash: await bcrypt.hash(DEMO_USER.password, config.bcryptRounds),
  });

  const months = monthRange(currentMonth(), 6);
  const entries = [];

  for (const { resources, monthlyBudget, ...projectFields } of PROJECTS) {
    const project = await Project.create({
      ...projectFields,
      owner: user._id,
      monthlyBudgetCents: toCents(monthlyBudget),
    });

    for (const [
      name,
      provider,
      category,
      service,
      region,
      environment,
      status,
      costs,
    ] of resources) {
      const resource = await Resource.create({
        owner: user._id,
        project: project._id,
        name,
        provider,
        category,
        service,
        region,
        environment,
        status,
      });

      costs.forEach((amount, i) => {
        if (amount === null) return;
        entries.push({
          owner: user._id,
          project: project._id,
          resource: resource._id,
          month: months[i],
          amountCents: toCents(amount),
        });
      });
    }
  }

  await CostEntry.insertMany(entries);

  console.log(
    `Seeded ${PROJECTS.length} projects and ${entries.length} cost entries (${months[0]} to ${months.at(-1)}).`,
  );
  console.log(`Log in with ${DEMO_USER.email} / ${DEMO_USER.password}`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
