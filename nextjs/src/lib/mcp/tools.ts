// The read-only tools. Everything they return comes from the same content files the pages render (public pages only).
// The site is in Japanese, so the content is too; the tool names, descriptions and field names are English.
import { FAQ_GROUPS } from "@/components/faq/faqData";
import { BLOG_POSTS } from "@/content/blogs";
import { COURSES } from "@/content/courses";
import { MENTORS } from "@/content/teams";
import { BRAND, BRAND_EN, EMAIL_INFO, EMAIL_SUPPORT, LINE_URL, SITE_URL } from "@/lib/site";

type Args = Record<string, unknown>;
type Schema = { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };

class UserError extends Error {}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const text = (args: Args, key: string) => (typeof args[key] === "string" ? (args[key] as string).trim().toLowerCase().slice(0, 200) : "");
const schema = (properties: Record<string, unknown> = {}, required?: string[]): Schema => ({
  type: "object",
  properties,
  ...(required ? { required } : {}),
  additionalProperties: false,
});

const STOP = new Set("a an and are can do does for from how i in is it of on or the to we what who with you your ib mentors".split(" "));

/** Items ranked by how many of the query's words they contain. Works for Japanese too: words are split on spaces and
 *  punctuation and matched as substrings. No query means everything, in page order. */
function search<T>(items: T[], query: string, haystack: (item: T) => string): T[] {
  const words = query.split(/[\s,.、。]+/).filter((w) => w.length > 1 && !STOP.has(w));
  if (!words.length) return items;
  return items
    .map((item) => {
      const hay = haystack(item).toLowerCase();
      return { item, score: words.filter((w) => hay.includes(w)).length };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

const abs = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path}`);

/** Rich text from the CMS files as plain text, one block per line. */
function plain(html: string): string {
  return html
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/ul|\/ol)\b[^>]*>/gi, "\n")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

const courseUrl = (slug: string) => abs(`/courses/${slug}`);
const mentorUrl = (slug: string) => abs(`/teams/${slug}`);
const postUrl = (slug: string) => abs(`/blogs/${slug}`);

const postBody = (html: string) => plain(html.includes("</h2>") ? html.slice(html.indexOf("</h2>")) : html);
const CATEGORIES = [...new Set(BLOG_POSTS.map((p) => p.category))];
const FAQS = FAQ_GROUPS.flatMap((g) => g.items.map((i) => ({ topic: g.title, ...i, url: abs("/faq") })));
const FAQ_TOPICS = FAQ_GROUPS.map((g) => g.title);

const overview = () => ({
  name: BRAND,
  name_en: BRAND_EN,
  website: SITE_URL,
  language: "Japanese. Mentors also work in English.",
  summary:
    "IBディプロマ（DP）を修了したメンターが、学習計画の設計からIA・EE・TOK対策、科目別の試験対策までを完全オンラインで伴走する、日本語のIB専門サポートサービスです。",
  summary_en:
    "An online International Baccalaureate mentoring service for students in Japan, delivered in Japanese by mentors who completed the IB Diploma themselves. Support covers study planning, IA, EE, TOK and subject exam preparation.",
  based_in: "東京都世田谷区 (Setagaya, Tokyo)",
  courses: COURSES.map((c) => ({ slug: c.slug, title: c.title, url: courseUrl(c.slug) })),
  pages: { courses: abs("/courses"), mentors: abs("/teams"), blog: abs("/blogs"), faq: abs("/faq"), contact: abs("/contact"), become_a_mentor: abs("/become-mentor") },
});

type Tool = { name: string; title: string; description: string; inputSchema: Schema; annotations: typeof READ_ONLY; run: (args: Args) => Record<string, unknown> };

const tool = (name: string, title: string, description: string, inputSchema: Schema, run: Tool["run"]): Tool => ({
  name,
  title,
  description,
  inputSchema,
  annotations: READ_ONLY,
  run,
});

export const TOOLS: Tool[] = [
  tool(
    "get_overview",
    "About IB Mentors",
    "What IB Mentors is: an online IB Diploma mentoring service in Japanese, where it is based, and the main pages of the site.",
    schema(),
    overview,
  ),
  tool(
    "get_courses",
    "Courses and prices",
    "The IB Mentors courses with the price shown on the courses page. Use get_course for a plan's full description.",
    schema({ query: { type: "string", description: "Words to look for, in Japanese or English, for example EE, IA or study plan. Leave empty to list all." } }),
    (args) => {
      const found = search(COURSES, text(args, "query"), (c) => `${c.slug} ${c.title} ${c.shortDescription} ${c.overview.join(" ")}`);
      return {
        total: found.length,
        courses: found.map((c) => ({
          slug: c.slug,
          title: c.title,
          description: c.shortDescription,
          price: c.card ? `${c.card.price}${c.card.priceUnit}` : null,
          format: c.card?.time ?? null,
          url: courseUrl(c.slug),
        })),
        url: abs("/courses"),
      };
    },
  ),
  tool(
    "get_course",
    "Course in full",
    "One course in full: what it includes, what it achieves, the course information and the price on its own page.",
    schema({ slug: { type: "string", enum: COURSES.map((c) => c.slug), description: "Slug from get_courses." } }, ["slug"]),
    (args) => {
      const slug = text(args, "slug");
      const c = COURSES.find((x) => x.slug === slug);
      if (!c) throw new UserError(`No course with that slug. Use one of: ${COURSES.map((x) => x.slug).join(", ")}.`);
      return {
        course: {
          slug: c.slug,
          title: c.title,
          description: c.shortDescription,
          price_on_courses_page: c.card ? `${c.card.price}${c.card.priceUnit}` : null,
          price_on_course_page: c.detailPrice,
          information: c.info.map(([label, value]) => ({ label, value })),
          includes: c.overview,
          summary: c.overviewDescription,
          details: c.content.map(plain).filter(Boolean),
          url: courseUrl(c.slug),
        },
      };
    },
  ),
  tool(
    "get_mentors",
    "Mentors",
    "The mentors profiled on the IB Mentors site: university, strong subjects and approach.",
    schema({ query: { type: "string", description: "Subject, university or name." } }),
    (args) => {
      const found = search(MENTORS, text(args, "query"), (m) => `${m.name} ${m.designation} ${m.description}`);
      return {
        total: found.length,
        mentors: found.map((m) => ({
          slug: m.slug,
          name: m.name,
          university: m.designation,
          description: m.description,
          image: m.image ? abs(m.image.src) : null,
          courses: m.courses.map((s) => ({ slug: s, url: courseUrl(s) })),
          url: mentorUrl(m.slug),
        })),
        url: abs("/teams"),
        become_a_mentor: abs("/become-mentor"),
      };
    },
  ),
  tool(
    "get_blog_posts",
    "Blog articles",
    "The IB Mentors blog: guides on EE, TOK, IA, Math AA and AI, CAS, exam preparation, university applications and parents. Returns a short excerpt for each; use get_blog_post for the full article.",
    schema({
      query: { type: "string", description: "Words to look for in the title or text, in Japanese or English." },
      category: { type: "string", enum: CATEGORIES, description: "Only this category." },
      limit: { type: "integer", minimum: 1, maximum: 20, description: "How many to return. Default 10." },
    }),
    (args) => {
      const category = typeof args.category === "string" ? args.category : "";
      if (category && !CATEGORIES.includes(category)) throw new UserError(`Unknown category. Use one of: ${CATEGORIES.join(", ")}.`);
      const limit = typeof args.limit === "number" && Number.isFinite(args.limit) ? Math.min(20, Math.max(1, Math.floor(args.limit))) : 10;
      const found = search(
        BLOG_POSTS.filter((p) => !category || p.category === category),
        text(args, "query"),
        (p) => `${p.slug} ${p.title} ${p.category} ${postBody(p.html)}`,
      );
      return {
        total: found.length,
        posts: found.slice(0, limit).map((p) => ({
          slug: p.slug,
          title: p.title,
          date: p.date,
          category: p.category,
          author: p.author,
          excerpt: postBody(p.html).replace(/\n/g, " ").slice(0, 160),
          url: postUrl(p.slug),
        })),
        categories: CATEGORIES,
        url: abs("/blogs"),
      };
    },
  ),
  tool(
    "get_blog_post",
    "Blog article in full",
    "One blog article as plain text.",
    schema({ slug: { type: "string", enum: BLOG_POSTS.map((p) => p.slug), description: "Slug from get_blog_posts." } }, ["slug"]),
    (args) => {
      const slug = text(args, "slug");
      const p = BLOG_POSTS.find((x) => x.slug === slug);
      if (!p) throw new UserError(`No article with that slug. Use one of: ${BLOG_POSTS.map((x) => x.slug).join(", ")}.`);
      return { post: { slug: p.slug, title: p.title, date: p.date, category: p.category, author: p.author, text: postBody(p.html), url: postUrl(p.slug) } };
    },
  ),
  tool(
    "get_faqs",
    "Frequently asked questions",
    "Questions and answers published on the IB Mentors FAQ page: the service, subjects and components covered, mentors, how online sessions work, prices and sign-up.",
    schema({
      query: { type: "string", description: "Words to look for in the question or answer, in Japanese or English." },
      topic: { type: "string", enum: FAQ_TOPICS, description: "Only this group." },
    }),
    (args) => {
      const topic = typeof args.topic === "string" ? args.topic : "";
      if (topic && !FAQ_TOPICS.includes(topic)) throw new UserError(`Unknown topic. Use one of: ${FAQ_TOPICS.join(", ")}.`);
      const found = search(
        FAQS.filter((f) => !topic || f.topic === topic),
        text(args, "query"),
        (f) => `${f.q} ${f.a}`,
      );
      return { total: found.length, faqs: found, topics: FAQ_TOPICS };
    },
  ),
  tool(
    "get_contact",
    "Contact details",
    "How to get in touch with IB Mentors: the LINE account for free consultations, email, the contact form and the address printed on the site.",
    schema(),
    () => ({
      free_consultation_line: LINE_URL,
      contact_form: abs("/contact"),
      email: EMAIL_SUPPORT,
      email_general: EMAIL_INFO,
      address: "〒156-0043 東京都世田谷区松原６丁目２９－７",
      reply_time: "LINE and chat enquiries are answered within 24 hours as a rule, per the site.",
      become_a_mentor: abs("/become-mentor"),
    }),
  ),
];

export type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

export function callTool(name: string, args: Args): ToolResult {
  const found = TOOLS.find((t) => t.name === name);
  try {
    if (!found) throw new UserError(`Unknown tool: ${name}`);
    const result = found.run(args);
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  } catch (error) {
    const message = error instanceof UserError ? error.message : `Something went wrong. Email ${EMAIL_SUPPORT}.`;
    return { content: [{ type: "text", text: message }], isError: true };
  }
}
