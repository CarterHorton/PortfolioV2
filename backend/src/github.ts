export type Repo = { url: string; pushedAt: string; language: string | null; stars: number }
export type Activity = {
  source: 'contributions' | 'public-events'
  total: number
  days: { date: string; count: number }[]
}
export type GitHubSummary = {
  username: string
  profileUrl: string
  recent: (Repo & { name: string })[]
  activity: Activity | null
}
export type GitHub = {
  repos(): Promise<Map<string, Repo>>
  summary(): Promise<GitHubSummary>
}

type RepoResponse = {
  full_name: string
  html_url: string
  pushed_at: string
  language: string | null
  stargazers_count: number
  fork: boolean
}

const HOUR = 60 * 60 * 1000
const LONGEST_WAIT = 1500

export function cached<T>(load: () => Promise<T>, fallback: T, now: () => number = Date.now, longestWait = LONGEST_WAIT): () => Promise<T> {
  let value = fallback
  let freshUntil = 0
  let pending: Promise<T> | undefined
  return () => {
    if (now() < freshUntil) return Promise.resolve(value)
    pending ??= load()
      .then(
        (loaded) => {
          value = loaded
          freshUntil = now() + HOUR
        },
        (error) => {
          console.error('Could not refresh external data', error)
          freshUntil = now() + HOUR / 12
        },
      )
      .then(() => {
        pending = undefined
        return value
      })
    let timer: NodeJS.Timeout
    const giveUp = new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(value), longestWait)
    })
    return Promise.race([pending, giveUp]).finally(() => clearTimeout(timer))
  }
}

export function countByDay(timestamps: string[], days: number, today: Date): Activity['days'] {
  const counts = new Map<string, number>()
  for (const timestamp of timestamps) {
    const date = timestamp.slice(0, 10)
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(today.getTime() - (days - 1 - index) * 24 * HOUR).toISOString().slice(0, 10)
    return { date, count: counts.get(date) ?? 0 }
  })
}

export function createGitHub(username: string, token?: string): GitHub {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-site',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  async function request(path: string, init?: RequestInit) {
    const response = await fetch(`https://api.github.com${path}`, { ...init, headers, signal: AbortSignal.timeout(10_000) })
    if (!response.ok) throw new Error(`GitHub ${path} returned ${response.status}`)
    return response.json()
  }

  async function contributions(): Promise<Activity> {
    const query = `query ($login: String!) {
      user(login: $login) { contributionsCollection { contributionCalendar {
        totalContributions weeks { contributionDays { date contributionCount } }
      } } }
    }`
    const { data } = (await request('/graphql', {
      method: 'POST',
      body: JSON.stringify({ query, variables: { login: username } }),
    })) as {
      data: {
        user: {
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: number
              weeks: { contributionDays: { date: string; contributionCount: number }[] }[]
            }
          }
        }
      }
    }
    const calendar = data.user.contributionsCollection.contributionCalendar
    const days = calendar.weeks.flatMap((week) => week.contributionDays)
    return {
      source: 'contributions',
      total: calendar.totalContributions,
      days: days.map((day) => ({ date: day.date, count: day.contributionCount })),
    }
  }

  async function publicEvents(): Promise<Activity> {
    const pages = (await Promise.all(
      [1, 2, 3].map((page) => request(`/users/${username}/events/public?per_page=100&page=${page}`)),
    )) as { created_at: string }[][]
    const days = countByDay(pages.flat().map((event) => event.created_at), 30, new Date())
    return { source: 'public-events', total: days.reduce((sum, day) => sum + day.count, 0), days }
  }

  const loadRepos = cached<RepoResponse[]>(
    async () => (await request(`/users/${username}/repos?sort=pushed&per_page=100`)) as RepoResponse[],
    [],
  )
  const loadActivity = cached<Activity | null>(token ? contributions : publicEvents, null)
  const toRepo = (repo: RepoResponse): Repo => ({
    url: repo.html_url,
    pushedAt: repo.pushed_at,
    language: repo.language,
    stars: repo.stargazers_count,
  })

  return {
    async repos() {
      return new Map((await loadRepos()).map((repo) => [repo.full_name.toLowerCase(), toRepo(repo)]))
    },
    async summary() {
      const [repos, activity] = await Promise.all([loadRepos(), loadActivity()])
      return {
        username,
        profileUrl: `https://github.com/${username}`,
        recent: repos
          .filter((repo) => !repo.fork)
          .slice(0, 5)
          .map((repo) => ({ name: repo.full_name.split('/')[1], ...toRepo(repo) })),
        activity,
      }
    },
  }
}
