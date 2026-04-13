import cron from "node-cron"
import { CRON_TIMEZONE } from "../config/constants"
import { deleteExpiredPortals } from "./portalService"

export function initializeCronJobs() {
  cron.schedule(
    "0 2 * * *",
    () => {
      void deleteExpiredPortals().catch((error) => {
        console.error("Failed to run portal expiration cleanup:", error)
      })
    },
    {
      timezone: CRON_TIMEZONE,
    },
  )

  console.log("Cron jobs initialized")
}
