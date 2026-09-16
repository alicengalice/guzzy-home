"use client";

import { FormEvent, useEffect, useState } from "react";

type MediaStatus = "watchlist" | "watched";

type SavedMedia = {
  id: string;
  title: string;
  status: MediaStatus;
  year?: string;
  type?: "movie" | "series";
  poster?: string | null;
  description?: string | null;
};

type MovieResult = Omit<SavedMedia, "status"> & { id: string; type: "movie" | "series" };

const storageKey = "homebase-saved-media";

function getSavedMedia(): SavedMedia[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const storedMedia = window.localStorage.getItem(storageKey);
    return storedMedia ? (JSON.parse(storedMedia) as SavedMedia[]) : [];
  } catch {
    window.localStorage.removeItem(storageKey);
    return [];
  }
}

export default function Home() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [savedMedia, setSavedMedia] = useState<SavedMedia[]>(getSavedMedia);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<MediaStatus>("watchlist");
  const [searchResults, setSearchResults] = useState<MovieResult[]>([]);
  const [searchError, setSearchError] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(savedMedia));
  }, [savedMedia]);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((response) => response.json() as Promise<{ authenticated: boolean }>)
      .then((data) => setIsSignedIn(data.authenticated))
      .catch(() => setIsSignedIn(false));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoggingIn(true);
    setLoginError("");

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      body: JSON.stringify({
        username: formData.get("username"),
        password: formData.get("password"),
      }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });

    if (response.ok) {
      setIsSignedIn(true);
    } else {
      const data = await response.json() as { error?: string };
      setLoginError(data.error ?? "Unable to sign in.");
    }

    setIsLoggingIn(false);
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setIsSignedIn(false);
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      return;
    }

    setIsSearching(true);
    setSearchError("");

    try {
      const response = await fetch(`/api/movies/search?q=${encodeURIComponent(trimmedTitle)}`);
      const data = (await response.json()) as { results?: MovieResult[]; error?: string };

      if (!response.ok) {
        setSearchResults([]);
        setSearchError(data.error ?? "Movie search failed.");
        return;
      }

      setSearchResults(data.results ?? []);
      if (!data.results?.length) {
        setSearchError("No films or series matched that title.");
      }
    } catch {
      setSearchResults([]);
      setSearchError("Movie search is temporarily unavailable.");
    } finally {
      setIsSearching(false);
    }
  }

  function handleAddMedia(movie: MovieResult) {
    setSavedMedia((currentMedia) => {
      if (currentMedia.some((media) => media.id === movie.id)) {
        return currentMedia;
      }

      return [...currentMedia, { ...movie, status }];
    });
    setSearchResults((currentResults) => currentResults.filter((result) => result.id !== movie.id));
  }

  function handleRemoveMedia(id: string) {
    setSavedMedia((currentMedia) => currentMedia.filter((media) => media.id !== id));
  }

  const watchlist = savedMedia.filter((media) => media.status === "watchlist");
  const watched = savedMedia.filter((media) => media.status === "watched");

  return (
    isSignedIn ? (
      <main className="dashboard-page">
        <header className="dashboard-header">
          <a className="dashboard-brand" href="#top" aria-label="Guzzy Home dashboard">
            <span className="dashboard-house" aria-hidden="true">H</span>
            Guzzy Home
          </a>
          <button className="sign-out-button" type="button" onClick={handleSignOut}>
            Sign out
          </button>
        </header>

        <section className="dashboard-content" id="top" aria-labelledby="dashboard-title">
          <p className="eyebrow">Movie room</p>
          <h1 id="dashboard-title">Movie nights start here.</h1>
          <p className="dashboard-intro">A shared place for films and series worth remembering.</p>

          <div className="movie-count" aria-label={`${savedMedia.length} movies saved`}>
            <span>{savedMedia.length}</span>
            {savedMedia.length === 1 ? "movie saved" : "movies saved"}
          </div>

          <form className="add-media-form" onSubmit={handleSearch}>
            <label htmlFor="media-title">Find a movie or series</label>
            <div className="add-media-row">
              <input
                id="media-title"
                name="media-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Search titles, like Spirited Away"
                required
              />
              <button type="submit" disabled={isSearching}>
                {isSearching ? "Searching..." : "Search"}
              </button>
            </div>
            <div className="status-picker" aria-label="Choose list">
              <button
                className={status === "watchlist" ? "status-choice is-selected" : "status-choice"}
                type="button"
                onClick={() => setStatus("watchlist")}
              >
                Watchlist
              </button>
              <button
                className={status === "watched" ? "status-choice is-selected" : "status-choice"}
                type="button"
                onClick={() => setStatus("watched")}
              >
                Watched
              </button>
            </div>
            {searchError && <p className="search-message" role="alert">{searchError}</p>}
            {searchResults.length > 0 && (
              <ul className="search-results" aria-label="Movie search results">
                {searchResults.map((movie) => (
                  <li className="search-result" key={movie.id}>
                    {movie.poster ? (
                      <div
                        className="search-result-poster"
                        aria-hidden="true"
                        style={{ backgroundImage: `url(${movie.poster})` }}
                      />
                    ) : (
                      <div className="search-result-poster poster-placeholder" aria-hidden="true">No poster</div>
                    )}
                    <div className="search-result-info">
                      <strong>{movie.title}</strong>
                      <span>{movie.year} · {movie.type === "series" ? "Series" : "Movie"}</span>
                    </div>
                    <button type="button" className="save-result-button" onClick={() => handleAddMedia(movie)}>
                      Add
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <section className="shelf-section" aria-labelledby="watchlist-title">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Up next</p>
                <h2 id="watchlist-title">Watchlist</h2>
              </div>
              <span className="count-badge">{watchlist.length}</span>
            </div>
            {watchlist.length === 0 ? (
              <div className="empty-shelf">
                <span className="empty-shelf-mark" aria-hidden="true">+</span>
                <p>Your watchlist is ready for its first pick.</p>
              </div>
            ) : (
              <ul className="media-list">
                {watchlist.map((media) => (
                  <li key={media.id}>
                    {media.poster ? (
                      <div className="media-poster" aria-hidden="true" style={{ backgroundImage: `url(${media.poster})` }} />
                    ) : (
                      <div className="media-poster poster-placeholder" aria-hidden="true">No poster</div>
                    )}
                    <div className="media-details">
                      <strong>{media.title}</strong>
                      {media.year && <span>{media.year} · {media.type === "series" ? "Series" : "Movie"}</span>}
                      {media.description && <p>{media.description}</p>}
                    </div>
                    <button className="remove-media-button" type="button" onClick={() => handleRemoveMedia(media.id)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="shelf-section" aria-labelledby="watched-title">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Already enjoyed</p>
                <h2 id="watched-title">Watched</h2>
              </div>
              <span className="count-badge count-badge-mint">{watched.length}</span>
            </div>
            {watched.length === 0 ? (
              <div className="empty-shelf empty-shelf-mint">
                <span className="empty-shelf-mark" aria-hidden="true">*</span>
                <p>Finished films and your ratings will live here.</p>
              </div>
            ) : (
              <ul className="media-list media-list-mint">
                {watched.map((media) => (
                  <li key={media.id}>
                    {media.poster ? (
                      <div className="media-poster" aria-hidden="true" style={{ backgroundImage: `url(${media.poster})` }} />
                    ) : (
                      <div className="media-poster poster-placeholder" aria-hidden="true">No poster</div>
                    )}
                    <div className="media-details">
                      <strong>{media.title}</strong>
                      {media.year && <span>{media.year} · {media.type === "series" ? "Series" : "Movie"}</span>}
                      {media.description && <p>{media.description}</p>}
                    </div>
                    <button className="remove-media-button" type="button" onClick={() => handleRemoveMedia(media.id)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </main>
    ) : (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="login-page">
        <div className="sun-shape" aria-hidden="true" />
        <div className="flower flower-one" aria-hidden="true" />
        <div className="flower flower-two" aria-hidden="true" />
        
        <section className="login-panel" aria-labelledby="login-title">
          <div className="running-dogs-embed">
            <iframe
              className="giphy-embed"
              src="https://giphy.com/embed/7tpA4NV2rHYm9r3Zcg"
              title="Running puppy animation"
              allowFullScreen
            />
            <a href="https://giphy.com/stickers/run-omw-pupumaru-7tpA4NV2rHYm9r3Zcg">
              via GIPHY
            </a>
          </div>
          
          <p className="eyebrow">Guzzy Home</p>
          <h1 id="login-title">A little place for movie nights</h1>
          <p className="intro">Sign in to begin your watchlist.</p>
          
          {isSignedIn ? (
            <div className="success-message" role="status">
              <span aria-hidden="true">+</span>
              <div>
                <strong>You&apos;re signed in.</strong>
                <p>Your movie shelf is the next little step.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="login-form">
              <label htmlFor="username">Admin username</label>
              <input
                id="username"
                name="username"
                type="text"
                placeholder="admin"
                autoComplete="username"
                required
              />
              
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Enter admin password"
                autoComplete="current-password"
                required
              />
              
              <button type="submit" disabled={isLoggingIn}>{isLoggingIn ? "Signing in..." : "Sign in"}</button>
            </form>
          )}

          {loginError && <p className="search-message" role="alert">{loginError}</p>}
          
          <p className="prototype-note">Private admin space</p>
        </section>
      </main>
    </div>
    )
  );
}
