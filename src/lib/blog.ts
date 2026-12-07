import "server-only";

import { prisma } from "./prisma";
import { sanitizeHtml } from "./sanitize";

/**
 * Blog posts. Storefront reads published posts only; the admin panel manages
 * drafts, cover images and SEO fields. Body HTML is sanitized on save and
 * again on render (defense in depth, same as StaticPage).
 */

export interface PostListItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string | null;
  coverImageAlt: string | null;
  publishedAt: Date | null;
  isPublished: boolean;
}

export interface PostDetail extends PostListItem {
  bodyHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: Date;
}

/** Published posts for the storefront blog index, newest first. */
export async function listPublishedPosts(): Promise<PostListItem[]> {
  return prisma.post.findMany({
    where: { isPublished: true },
    orderBy: { publishedAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      coverImage: true,
      coverImageAlt: true,
      publishedAt: true,
      isPublished: true,
    },
  });
}

/** Single published post by slug (storefront). */
export async function getPublishedPost(slug: string): Promise<PostDetail | null> {
  const post = await prisma.post.findUnique({ where: { slug } });
  if (!post || !post.isPublished) return null;
  return {
    ...post,
    bodyHtml: sanitizeHtml(post.bodyHtml),
  };
}

/** All posts for the admin list, drafts included. */
export async function listAllPosts(): Promise<PostListItem[]> {
  return prisma.post.findMany({
    orderBy: [{ isPublished: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      coverImage: true,
      coverImageAlt: true,
      publishedAt: true,
      isPublished: true,
    },
  });
}

/** Single post by id for the admin editor (drafts included). */
export async function getPostById(id: string): Promise<PostDetail | null> {
  return prisma.post.findUnique({ where: { id } });
}
