import { getDatabase } from "./db";
import { 
  contacts, 
  news, 
  media, 
  robots, 
  teamMembers, 
  awards,
  type InsertAward,
  type InsertContact,
  type InsertMedia,
  type InsertNews,
  type InsertRobot,
  type InsertTeamMember,
} from "@shared/schema";
import { and, desc, eq } from "drizzle-orm";

export const storage = {
  async createContact(contactData: InsertContact) {
    const db = getDatabase();
    const [newContact] = await db.insert(contacts).values(contactData).returning();
    return newContact;
  },

  async getContacts() {
    const db = getDatabase();
    return await db.select().from(contacts).orderBy(desc(contacts.createdAt));
  },

  async createNews(newsData: InsertNews) {
    const db = getDatabase();
    const [newsItem] = await db.insert(news).values(newsData).returning();
    return newsItem;
  },

  async getNews() {
    const db = getDatabase();
    return await db.select().from(news).orderBy(desc(news.createdAt));
  },

  async deleteNews(id: number) {
    const db = getDatabase();
    await db.delete(news).where(eq(news.id, id));
  },

  async createMedia(mediaData: InsertMedia) {
    const db = getDatabase();
    const [mediaItem] = await db.insert(media).values(mediaData).returning();
    return mediaItem;
  },

  async getMedia({ category, includeHidden }: { category?: string; includeHidden: boolean }) {
    const db = getDatabase();
    return await db
      .select()
      .from(media)
      .where(
        and(
          category ? eq(media.category, category) : undefined,
          includeHidden ? undefined : eq(media.isVisible, true),
        ),
      )
      .orderBy(desc(media.createdAt));
  },

  async deleteMedia(id: number) {
    const db = getDatabase();
    await db.delete(media).where(eq(media.id, id));
  },

  async updateMedia(id: number, mediaData: Partial<InsertMedia>) {
    const db = getDatabase();
    const [updatedMedia] = await db.update(media).set(mediaData).where(eq(media.id, id)).returning();
    return updatedMedia;
  },

  async createRobot(robotData: InsertRobot) {
    const db = getDatabase();
    const [robot] = await db.insert(robots).values(robotData).returning();
    return robot;
  },

  async getRobots() {
    const db = getDatabase();
    return await db.select().from(robots).orderBy(desc(robots.year));
  },

  async deleteRobot(id: number) {
    const db = getDatabase();
    await db.delete(robots).where(eq(robots.id, id));
  },

  async createTeamMember(memberData: InsertTeamMember) {
    const db = getDatabase();
    const [member] = await db.insert(teamMembers).values(memberData).returning();
    return member;
  },

  async getTeamMembers() {
    const db = getDatabase();
    return await db.select().from(teamMembers).orderBy(desc(teamMembers.year));
  },

  async deleteTeamMember(id: number) {
    const db = getDatabase();
    await db.delete(teamMembers).where(eq(teamMembers.id, id));
  },

  async createAward(awardData: InsertAward) {
    const db = getDatabase();
    const [award] = await db.insert(awards).values(awardData).returning();
    return award;
  },

  async getAwards() {
    const db = getDatabase();
    return await db.select().from(awards).orderBy(desc(awards.year));
  },

  async deleteAward(id: number) {
    const db = getDatabase();
    await db.delete(awards).where(eq(awards.id, id));
  },
};
