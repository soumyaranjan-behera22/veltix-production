// Site-wide details, in one place. The hero and Contact both read these,
// so changing a value here updates it everywhere.
//
// The month updates by itself: from the 20th it shows the next month.
// Fully booked? Replace the line below with, for example:
//   export const AVAILABILITY = "Booking March projects";
function bookingMonth(now = new Date()) {
  const month = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 20 ? 1 : 0), 1);
  return month.toLocaleString("en-US", { month: "long" });
}
export const AVAILABILITY = `Booking ${bookingMonth()} projects`;
export const AGENCY_EMAIL = "veltixagency@gmail.com";

// Tap Thali, our QR ordering product for cafes and restaurants.
export const TAP_THALI_URL = "https://tapthali-site.veltixagency.workers.dev";

// Pricing buttons send this event so Contact knows which plan
// the visitor came from.
export const PLAN_EVENT = "veltix:plan";

// "Get a free demo" buttons send this, so Contact opens on Tap Thali.
export const DEMO_EVENT = "veltix:demo";
