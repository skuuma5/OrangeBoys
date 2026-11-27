import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface ProfileAvatarOption {
  id: string;
  label: string;
  category: "Person" | "Movie" | "Series";
  url: string;
}

/**
 * Returns real TMDB people headshots (trending persons) as avatar options.
 * Falls back to popular movie posters if the person endpoint fails.
 */
export async function GET() {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return NextResponse.json({ avatars: [] });

  try {
    // Fetch trending people (real headshots — actors, directors, etc.)
    const [personRes, personRes2] = await Promise.all([
      fetch(
        `https://api.themoviedb.org/3/trending/person/week?api_key=${apiKey}&language=en-US&page=1`,
        { next: { revalidate: 3600 } }
      ),
      fetch(
        `https://api.themoviedb.org/3/trending/person/week?api_key=${apiKey}&language=en-US&page=2`,
        { next: { revalidate: 3600 } }
      ),
    ]);

    const avatars: ProfileAvatarOption[] = [];
    const seen = new Set<string>();

    for (const res of [personRes, personRes2]) {
      if (!res.ok) continue;
      const data = await res.json();
      const results: Array<{ id: number; name: string; profile_path: string | null }> =
        data.results ?? [];

      for (const person of results) {
        if (!person.profile_path) continue;
        const url = `https://image.tmdb.org/t/p/w185${person.profile_path}`;
        if (seen.has(url)) continue;
        seen.add(url);
        avatars.push({
          id: `person-${person.id}`,
          label: person.name,
          category: "Person",
          url,
        });
        if (avatars.length >= 24) break;
      }
      if (avatars.length >= 24) break;
    }

    // If we don't have enough people, top-up with popular movie posters
    if (avatars.length < 12) {
      const fallbackRes = await fetch(
        `https://api.themoviedb.org/3/movie/popular?api_key=${apiKey}&language=en-US&page=1`,
        { next: { revalidate: 3600 } }
      );
      if (fallbackRes.ok) {
        const fallbackData = await fallbackRes.json();
        for (const movie of (fallbackData.results ?? []).slice(0, 12)) {
          if (!movie.poster_path) continue;
          const url = `https://image.tmdb.org/t/p/w185${movie.poster_path}`;
          if (seen.has(url)) continue;
          seen.add(url);
          avatars.push({
            id: `movie-${movie.id}`,
            label: movie.title ?? movie.name,
            category: "Movie",
            url,
          });
        }
      }
    }

    return NextResponse.json({ avatars });
  } catch {
    return NextResponse.json({ avatars: [] });
  }
}
