import { postgresAdapter } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Users } from './collections/Users'
import { Projects } from './collections/Projects'
import { Missions } from './collections/Missions'
import { MissionTypes } from './collections/MissionTypes'
import { MissionPlanners } from './collections/MissionPlanners'
import { Planners } from './collections/Planners'
import { Books } from './collections/Books'
import { Chapters } from './collections/Chapters'
import { Notes } from './collections/Notes'
import { FlashCards } from './collections/FlashCards'
import { Pages } from './collections/Pages'
import { TimeLogs } from './collections/TimeLogs'
import { Exams } from './collections/Exams'
import { TestScores } from './collections/TestScores'
import { Habits } from './collections/Habits'
import { Schedules } from './collections/Schedules'
import { Header } from './Header/config'
import { Footer } from './Footer/config'
import { plugins } from './plugins'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'
import { createSyncTask } from './lib/syncService'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      beforeDashboard: ['@/components/BeforeDashboard'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
    meta: {
      titleSuffix: ' | ToggleDawn',
    },
  },
  routes: {
    admin: '/super-master',
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
    push: false,
  }),
  collections: [
    // Core
    Projects,
    MissionTypes,
    Missions,
    MissionPlanners,
    Planners,
    // Study (SEO-enabled silo)
    Books,
    Chapters,
    Notes,
    FlashCards,
    // Tracking
    TimeLogs,
    Exams,
    TestScores,
    Habits,
    Schedules,
    // Pages Builder
    Pages,
    // System
    Categories,
    Media,
    Users,
  ],
  cors: [getServerSideURL()].filter(Boolean),
  globals: [Header, Footer],
  plugins,
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        if (req.user) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [createSyncTask()],
  },
})
