import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

type OmdbSearchItem = {
  imdbID: string;
  Title: string;
  Year: string;
  Type: "movie" | "series" | "episode";
  Poster: string;
};

type OmdbDetail = {
  Plot?: string;
};

type OmdbResponse = {
  Response: "True" | "False";
  Search?: OmdbSearchItem[];
  Error?: string;
};

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured yet." }, { status: 503 });
  }
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims?.sub) {
    return NextResponse.json({ error: "You must sign in first." }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim();
  const apiKey = process.env.OMDB_API_KEY;

  if (!query) {
    return NextResponse.json({ error: "Enter a title to search." }, { status: 400 });
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: "Movie search is not configured yet. Add OMDB_API_KEY to .env.local." },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(
      `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&s=${encodeURIComponent(query)}`,
      { next: { revalidate: 300 } },
    );
    const data = (await response.json()) as OmdbResponse;

    if (!response.ok || data.Response === "False") {
      return NextResponse.json(
        { error: data.Error ?? "Movie search failed." },
        { status: response.ok ? 404 : response.status },
      );
    }

    const results = data.Search ?? [];
    const movieResults = results.filter((item) => item.Type === "movie" || item.Type === "series");
    const detailedResults = await Promise.all(movieResults.map(async (item) => {
      const detailResponse = await fetch(
        `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&i=${encodeURIComponent(item.imdbID)}&plot=short`,
        { next: { revalidate: 3600 } },
      );
      const detail = detailResponse.ok ? (await detailResponse.json() as OmdbDetail) : {};

      return {
        id: item.imdbID,
        title: item.Title,
        year: item.Year,
        type: item.Type,
        poster: item.Poster !== "N/A" ? item.Poster : null,
        description: detail.Plot && detail.Plot !== "N/A" ? detail.Plot : null,
      };
    }));

    return NextResponse.json({ results: detailedResults });
  } catch {
    return NextResponse.json({ error: "Movie search is temporarily unavailable." }, { status: 502 });
  }
}