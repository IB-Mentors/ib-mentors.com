import { SITE_URL, EMAIL_SUPPORT, LINE_URL } from "@/lib/site";

export const MCP_URL = `${SITE_URL}/api/mcp`;
export const REGISTRY_NAME = "com.ib-mentors/ibmentors";

export const SERVER_INFO = {
  name: "ibmentors",
  title: "IB Mentors",
  version: "1.1.0",
  websiteUrl: SITE_URL,
};

export const DESCRIPTION =
  "Public information about IB Mentors (IBメンター), an online IB Diploma mentoring service in Japanese for students in Japan: courses and prices, mentors, FAQs, blog articles and contact details, and a tool to send an enquiry to the team. Read-only except send_enquiry.";

export const INSTRUCTIONS =
  `${DESCRIPTION} The site content is in Japanese, so results are in Japanese; answer in the user's language. Use the page URL on each result as the source. ` +
  `Prices are the ones printed on the site. The server is read-only except send_enquiry, which sends a real enquiry by email to the IB Mentors team, who read Japanese. Use it only after the user has given their own name and email address, seen the exact message and agreed to send it, and call it once. It cannot book a consultation: for a free consultation send people to LINE ${LINE_URL}, ${SITE_URL}/contact or ${EMAIL_SUPPORT}.`;
