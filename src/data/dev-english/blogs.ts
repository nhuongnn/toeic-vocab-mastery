export interface EngineeringBlog {
  /**
   * Where the posts are read from: a feed, or a page that lists them. The part after "#" keeps
   * only the posts of that category.
   */
  id: string;
  name: string;
  url: string;
}

export const engineeringBlogs: EngineeringBlog[] = [
  { id: 'https://netflixtechblog.com/feed', name: 'Netflix', url: 'https://netflixtechblog.com' },
  // No feed, and now and then a bot check in place of the page. An article can be pasted then.
  { id: 'https://www.uber.com/us/en/blog/engineering', name: 'Uber', url: 'https://www.uber.com/us/en/blog/engineering' },
  { id: 'https://engineering.atspotify.com/feed', name: 'Spotify', url: 'https://engineering.atspotify.com' },
  { id: 'https://engineering.grab.com/feed.xml', name: 'Grab', url: 'https://engineering.grab.com' },
  { id: 'https://www.anthropic.com/engineering', name: 'Anthropic', url: 'https://www.anthropic.com/engineering' },
  { id: 'https://openai.com/news/rss.xml#Engineering', name: 'OpenAI', url: 'https://openai.com/news/engineering' },
];
