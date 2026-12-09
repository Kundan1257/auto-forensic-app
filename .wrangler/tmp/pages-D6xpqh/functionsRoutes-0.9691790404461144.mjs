import { onRequest as __api_payments_razorpay_verify_ts_onRequest } from "/Users/kundankumar/auto-forensic-app-1/functions/api/payments/razorpay/verify.ts"
import { onRequest as __api_diagnose_ts_onRequest } from "/Users/kundankumar/auto-forensic-app-1/functions/api/diagnose.ts"
import { onRequest as __api_unlock_ts_onRequest } from "/Users/kundankumar/auto-forensic-app-1/functions/api/unlock.ts"

export const routes = [
    {
      routePath: "/api/payments/razorpay/verify",
      mountPath: "/api/payments/razorpay",
      method: "",
      middlewares: [],
      modules: [__api_payments_razorpay_verify_ts_onRequest],
    },
  {
      routePath: "/api/diagnose",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api_diagnose_ts_onRequest],
    },
  {
      routePath: "/api/unlock",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api_unlock_ts_onRequest],
    },
  ]