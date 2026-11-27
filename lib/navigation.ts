export function getSafeBackFallback(pathname: string): string {
  if (pathname.startsWith("/movie/") || pathname.startsWith("/category/movie/")) {
    return "/movies";
  }
  if (pathname.startsWith("/series/") || pathname.startsWith("/category/tv/")) {
    return "/series";
  }
  if (pathname.startsWith("/anime/") || pathname.startsWith("/category/anime/")) {
    return "/anime";
  }
  return "/";
}

