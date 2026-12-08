import { SITE_URL, EMAIL_SUPPORT, LINE_URL } from "@/lib/site";

export const MCP_URL = `${SITE_URL}/api/mcp`;
export const REGISTRY_NAME = "com.ib-mentors/ibmentors";

export const SERVER_INFO = {
  name: "ibmentors",
  title: "IB Mentors",
  version: "1.0.0",
  websiteUrl: SITE_URL,
};

export const DESCRIPTION =
  "Read-only public information about IB Mentors (IBメンター), an online IB Diploma mentoring service in Japanese for students in Japan: courses and prices, mentors, FAQs, blog articles and contact details.";

export const INSTRUCTIONS =
  `${DESCRIPTION} The site content is in Japanese, so results are in Japanese; answer in the user's language. Use the page URL on each result as the source. ` +
  `Prices are the ones printed on the site. This server cannot send an enquiry or book a consultation: send people to LINE ${LINE_URL}, ${SITE_URL}/contact or ${EMAIL_SUPPORT}.`;
