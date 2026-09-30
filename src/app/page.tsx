"use client";

import Image from "next/image";
import { DragEvent, FormEvent, useEffect, useState } from "react";

type MediaStatus = "watchlist" | "watching" | "watched";
type SavedMedia = { id: string; recordId: string; title: string; status: MediaStatus; year?: string; type: "movie" | "series"; poster?: string | null; description?: string | null };
type MovieResult = Omit<SavedMedia, "recordId" | "status">;
type TaskCategory = "House chores" | "Grocery trip" | "Admin & operations";
type HouseholdTask = { id: string; title: string; date: string; category: TaskCategory; completed: boolean };
type Note = { id: string; text: string; createdAt: string };
type DashboardData = { media: SavedMedia[]; tasks: HouseholdTask[]; notes: Note[]; error?: string };

const taskCategories: TaskCategory[] = ["House chores", "Grocery trip", "Admin & operations"];

function MediaShelf({ media, status, title, kicker, emptyMessage, onDrop, onRemove }: { media: SavedMedia[]; status: MediaStatus; title: string; kicker: string; emptyMessage: string; onDrop: (event: DragEvent<HTMLElement>, status: MediaStatus) => void; onRemove: (item: SavedMedia) => void }) {
  const isMint = status === "watched";
  return <section className="shelf-section" aria-labelledby={`${status}-title`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => onDrop(event, status)}>
    <div className="section-heading"><div><p className="section-kicker">{kicker}</p><h2 id={`${status}-title`}>{title}</h2></div><span className={`count-badge ${isMint ? "count-badge-mint" : ""}`}>{media.length}</span></div>
    {media.length === 0 ? <div className={`empty-shelf ${isMint ? "empty-shelf-mint" : ""}`}><span className="empty-shelf-mark" aria-hidden="true">+</span><p>{emptyMessage}</p></div> : <ul className={`media-list ${isMint ? "media-list-mint" : ""}`}>{media.map((item) => <li key={item.recordId} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", item.recordId)}>{item.poster ? <div className="media-poster" aria-hidden="true" style={{ backgroundImage: `url(${item.poster})` }} /> : <div className="media-poster poster-placeholder" aria-hidden="true">No poster</div>}<div className="media-details"><strong>{item.title}</strong>{item.year && <span>{item.year} · {item.type === "series" ? "Series" : "Movie"}</span>}{item.description && <p>{item.description}</p>}</div><button className="remove-media-button" type="button" onClick={() => onRemove(item)}>Remove</button></li>)}</ul>}
  </section>;
}

function HomeIconCredit() {
  return <footer className="icon-credit"><a href="https://www.flaticon.com/free-icons/home" title="home icons">Home icons created by Magnific - Flaticon</a></footer>;
}

export default function Home() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [activeTab, setActiveTab] = useState<"movies" | "home">("home");
  const [activeHomeTab, setActiveHomeTab] = useState<"tasks" | "notes">("tasks");
  const [savedMedia, setSavedMedia] = useState<SavedMedia[]>([]);
  const [tasks, setTasks] = useState<HouseholdTask[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<MediaStatus>("watchlist");
  const [searchResults, setSearchResults] = useState<MovieResult[]>([]);
  const [searchError, setSearchError] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDate, setTaskDate] = useState("");
  const [taskCategory, setTaskCategory] = useState<TaskCategory>(taskCategories[0]);
  const [noteText, setNoteText] = useState("");

  async function loadDashboard() {
    const response = await fetch("/api/dashboard");
    const data = await response.json() as DashboardData;
    if (!response.ok) throw new Error(data.error ?? "Could not load household data.");
    setSavedMedia(data.media);
    setTasks(data.tasks);
    setNotes(data.notes);
  }

  useEffect(() => {
    fetch("/api/auth/session").then((response) => response.json() as Promise<{ authenticated: boolean }>).then((data) => setIsSignedIn(data.authenticated)).catch(() => setIsSignedIn(false));
  }, []);
  useEffect(() => {
    if (!isSignedIn) return;
    let isActive = true;
    const refreshDashboard = () => {
      fetch("/api/dashboard")
        .then(async (response) => {
          const data = await response.json() as DashboardData;
          if (!response.ok) throw new Error(data.error ?? "Could not load household data.");
          return data;
        })
        .then((data) => {
          if (!isActive) return;
          setSavedMedia(data.media);
          setTasks(data.tasks);
          setNotes(data.notes);
        })
        .catch((error: Error) => {
          if (isActive) setSearchError(error.message);
        });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshDashboard();
    };

    refreshDashboard();
    document.addEventListener("visibilitychange", refreshWhenVisible);
    const refreshInterval = window.setInterval(refreshWhenVisible, 5_000);
    return () => {
      isActive = false;
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.clearInterval(refreshInterval);
    };
  }, [isSignedIn]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setIsLoggingIn(true); setLoginError("");
    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", { body: JSON.stringify({ username: formData.get("username"), password: formData.get("password") }), headers: { "Content-Type": "application/json" }, method: "POST" });
    if (response.ok) setIsSignedIn(true); else { const data = await response.json() as { error?: string }; setLoginError(data.error ?? "Unable to sign in."); }
    setIsLoggingIn(false);
  }
  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const trimmedTitle = title.trim(); if (!trimmedTitle) return;
    setIsSearching(true); setSearchError("");
    try { const response = await fetch(`/api/movies/search?q=${encodeURIComponent(trimmedTitle)}`); const data = await response.json() as { results?: MovieResult[]; error?: string }; if (!response.ok) throw new Error(data.error ?? "Movie search failed."); setSearchResults(data.results ?? []); if (!data.results?.length) setSearchError("No films or series matched that title."); } catch (error) { setSearchResults([]); setSearchError(error instanceof Error ? error.message : "Movie search is temporarily unavailable."); } finally { setIsSearching(false); }
  }
  async function saveDashboardItem(type: "media" | "task" | "note", item: Record<string, unknown>) {
    const response = await fetch("/api/dashboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, item }) });
    if (!response.ok) { const data = await response.json() as { error?: string }; throw new Error(data.error ?? "Could not save that item."); }
    await loadDashboard();
  }
  async function handleAddMedia(movie: MovieResult) { try { await saveDashboardItem("media", { ...movie, status }); setSearchResults((current) => current.filter((item) => item.id !== movie.id)); } catch (error) { setSearchError(error instanceof Error ? error.message : "Could not save that title."); } }
  async function handleDropMedia(event: DragEvent<HTMLElement>, nextStatus: MediaStatus) { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); if (!id) return; const response = await fetch("/api/dashboard", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "media", id, changes: { status: nextStatus } }) }); if (response.ok) await loadDashboard(); }
  async function removeItem(type: "media" | "task" | "note", id: string) { const response = await fetch(`/api/dashboard?type=${type}&id=${encodeURIComponent(id)}`, { method: "DELETE" }); if (response.ok) await loadDashboard(); }
  async function handleAddTask(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!taskTitle.trim() || !taskDate) return; try { await saveDashboardItem("task", { title: taskTitle.trim(), date: taskDate, category: taskCategory }); setTaskTitle(""); setTaskDate(""); } catch (error) { setSearchError(error instanceof Error ? error.message : "Could not save that task."); } }
  async function handleAddNote(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!noteText.trim()) return; try { await saveDashboardItem("note", { text: noteText.trim() }); setNoteText(""); } catch (error) { setSearchError(error instanceof Error ? error.message : "Could not save that note."); } }
  async function toggleTask(task: HouseholdTask) { const response = await fetch("/api/dashboard", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "task", id: task.id, changes: { completed: !task.completed } }) }); if (response.ok) await loadDashboard(); }

  if (!isSignedIn) return <main className="login-page"><div className="sun-shape" aria-hidden="true" /><div className="flower flower-one" aria-hidden="true" /><div className="flower flower-two" aria-hidden="true" /><header className="dashboard-header login-header"><a className="dashboard-brand" href="#login-title" aria-label="Guzzy Home sign in"><span className="dashboard-house" aria-hidden="true"><Image src="/assets/home.png" alt="" height={28} width={28} /></span>Guzzy Home</a><span className="login-header-note">Private household</span></header><section className="login-layout" aria-labelledby="login-title"><div className="login-copy"><p className="eyebrow">Home base</p><h1 id="login-title">A shared space for everyday life.</h1><p className="intro">Keep plans, notes, and movie nights together, wherever you check in.</p><div className="running-dogs-embed"><iframe className="giphy-embed" src="https://giphy.com/embed/7tpA4NV2rHYm9r3Zcg" title="Running puppy animation" allowFullScreen /><a href="https://giphy.com/stickers/run-omw-pupumaru-7tpA4NV2rHYm9r3Zcg">via GIPHY</a></div></div><section className="login-panel" aria-labelledby="sign-in-title"><p className="eyebrow">Sign in</p><h2 id="sign-in-title">Welcome back</h2><form onSubmit={handleSubmit} className="login-form"><label htmlFor="username">Username</label><input id="username" name="username" type="text" placeholder="admin" autoComplete="username" required /><label htmlFor="password">Password</label><input id="password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required /><button type="submit" disabled={isLoggingIn}>{isLoggingIn ? "Signing in..." : "Sign in"}</button></form>{loginError && <p className="search-message" role="alert">{loginError}</p>}</section></section><HomeIconCredit /></main>;

  const watchlist = savedMedia.filter((item) => item.status === "watchlist");
  const watching = savedMedia.filter((item) => item.status === "watching");
  const watched = savedMedia.filter((item) => item.status === "watched");
  return <main className="dashboard-page"><header className="dashboard-header"><a className="dashboard-brand" href="#top" aria-label="Guzzy Home dashboard"><span className="dashboard-house" aria-hidden="true"><Image src="/assets/home.png" alt="" height={28} width={28} /></span>Guzzy Home</a><button className="sign-out-button" type="button" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); setIsSignedIn(false); }}>Sign out</button></header><section className="dashboard-content" id="top"><nav className="app-tabs" aria-label="Home sections"><button type="button" className={activeTab === "home" ? "app-tab is-active" : "app-tab"} onClick={() => setActiveTab("home")}>Home</button><button type="button" className={activeTab === "movies" ? "app-tab is-active" : "app-tab"} onClick={() => setActiveTab("movies")}>Movies & shows</button></nav>{searchError && <p className="search-message" role="alert">{searchError}</p>}
    {activeTab === "movies" ? <section aria-labelledby="movies-title"><p className="eyebrow">Movie room</p><h1 id="movies-title">Movie nights start here.</h1><p className="dashboard-intro">A shared place for films and series worth remembering. Drag saved titles between shelves to update them.</p><div className="movie-count"><span>{savedMedia.length}</span>{savedMedia.length === 1 ? "title saved" : "titles saved"}</div><form className="add-media-form" onSubmit={handleSearch}><label htmlFor="media-title">Find a movie or series</label><div className="add-media-row"><input id="media-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Search titles, like Spirited Away" required /><button type="submit" disabled={isSearching}>{isSearching ? "Searching..." : "Search"}</button></div><div className="status-picker" aria-label="Choose list">{(["watchlist", "watching", "watched"] as MediaStatus[]).map((item) => <button key={item} className={status === item ? "status-choice is-selected" : "status-choice"} type="button" onClick={() => setStatus(item)}>{item === "watchlist" ? "Watchlist" : item === "watching" ? "Watching" : "Watched"}</button>)}</div>{searchResults.length > 0 && <ul className="search-results">{searchResults.map((movie) => <li className="search-result" key={movie.id}>{movie.poster ? <div className="search-result-poster" aria-hidden="true" style={{ backgroundImage: `url(${movie.poster})` }} /> : <div className="search-result-poster poster-placeholder">No poster</div>}<div className="search-result-info"><strong>{movie.title}</strong><span>{movie.year} · {movie.type === "series" ? "Series" : "Movie"}</span></div><button type="button" className="save-result-button" onClick={() => handleAddMedia(movie)}>Add</button></li>)}</ul>}</form><MediaShelf media={watchlist} status="watchlist" title="Watchlist" kicker="Up next" emptyMessage="Your watchlist is ready for its first pick." onDrop={handleDropMedia} onRemove={(item) => removeItem("media", item.recordId)} /><MediaShelf media={watching} status="watching" title="Watching" kicker="In progress" emptyMessage="Titles you have started will live here." onDrop={handleDropMedia} onRemove={(item) => removeItem("media", item.recordId)} /><MediaShelf media={watched} status="watched" title="Watched" kicker="Already enjoyed" emptyMessage="Finished films and series will live here." onDrop={handleDropMedia} onRemove={(item) => removeItem("media", item.recordId)} /></section> : <section aria-labelledby="home-title"><p className="eyebrow">Home base</p><h1 id="home-title">The little things, together.</h1><p className="dashboard-intro">Keep a shared view of upcoming errands, household jobs, and anything on your mind.</p><nav className="home-subtabs" aria-label="Home content"><button type="button" className={activeHomeTab === "tasks" ? "home-subtab is-active" : "home-subtab"} onClick={() => setActiveHomeTab("tasks")}>Tasks <span>{tasks.filter((task) => !task.completed).length}</span></button><button type="button" className={activeHomeTab === "notes" ? "home-subtab is-active" : "home-subtab"} onClick={() => setActiveHomeTab("notes")}>Notes & concerns <span>{notes.length}</span></button></nav>{activeHomeTab === "tasks" ? <section className="home-panel home-panel-wide" aria-labelledby="tasks-title"><div className="section-heading"><div><p className="section-kicker">Calendar list</p><h2 id="tasks-title">To-do</h2></div><span className="count-badge">{tasks.filter((task) => !task.completed).length}</span></div><form className="compact-form" onSubmit={handleAddTask}><label htmlFor="task-title">Add a task</label><input id="task-title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Book the plumber" required /><div className="task-fields"><input aria-label="Due date" type="date" value={taskDate} onChange={(event) => setTaskDate(event.target.value)} required /><select aria-label="Task category" value={taskCategory} onChange={(event) => setTaskCategory(event.target.value as TaskCategory)}>{taskCategories.map((category) => <option key={category}>{category}</option>)}</select></div><button type="submit">Add task</button></form>{tasks.length === 0 ? <p className="empty-copy">No tasks yet. Add the next thing that needs doing.</p> : <ul className="task-list">{tasks.map((task) => <li key={task.id} className={task.completed ? "is-complete" : ""}><input aria-label={`Mark ${task.title} complete`} type="checkbox" checked={task.completed} onChange={() => toggleTask(task)} /><div><strong>{task.title}</strong><span>{new Date(`${task.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · {task.category}</span></div><button className="icon-text-button" type="button" onClick={() => removeItem("task", task.id)}>Remove</button></li>)}</ul>}</section> : <section className="home-panel home-panel-wide" aria-labelledby="notes-title"><div className="section-heading"><div><p className="section-kicker">Shared space</p><h2 id="notes-title">Notes & concerns</h2></div></div><form className="compact-form" onSubmit={handleAddNote}><label htmlFor="note-text">New note</label><textarea id="note-text" value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="A thought, reminder, or something to talk about..." rows={4} required /><button type="submit">Save note</button></form>{notes.length === 0 ? <p className="empty-copy">Nothing noted yet.</p> : <ul className="note-list">{notes.map((note) => <li key={note.id}><p>{note.text}</p><div><span>{new Date(note.createdAt).toLocaleDateString()}</span><button className="icon-text-button" type="button" onClick={() => removeItem("note", note.id)}>Remove</button></div></li>)}</ul>}</section>}</section>}</section><HomeIconCredit /></main>;
}