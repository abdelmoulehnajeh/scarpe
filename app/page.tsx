"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Play, Eye, Download, RefreshCw, Square, AlertCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface Comment {
  id: string
  username: string
  avatar: string
  text: string
  timestamp: string
  likes?: number
  badges?: string[]
}

interface ScrapingSession {
  id: string
  url: string
  status: "idle" | "scraping" | "completed" | "error" | "live"
  comments: Comment[]
  totalComments: number
}

export default function TikTokCommentScraper() {
  const [sessions, setSessions] = useState<ScrapingSession[]>([
    { id: "1", url: "", status: "idle", comments: [], totalComments: 0 },
    { id: "2", url: "", status: "idle", comments: [], totalComments: 0 },
    { id: "3", url: "", status: "idle", comments: [], totalComments: 0 },
  ])

  const [selectedSession, setSelectedSession] = useState<string>("1")
  const [isRealTimeMode, setIsRealTimeMode] = useState(false)
  const [isLiveScraping, setIsLiveScraping] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const [error, setError] = useState<string>("")

  const scrollToBottom = () => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]")
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }

  const handleUrlChange = (sessionId: string, url: string) => {
    setSessions((prev) => prev.map((session) => (session.id === sessionId ? { ...session, url } : session)))
  }

  const handleGetComments = async (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId)
    if (!session?.url) return

    setError("")
    setSessions((prev) =>
      prev.map((session) => (session.id === sessionId ? { ...session, status: "scraping", comments: [] } : session)),
    )

    try {
      const response = await fetch("/api/scrape-comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: session.url }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to scrape comments")
      }

      setSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                status: "completed",
                comments: data.comments || [],
                totalComments: data.total || 0,
              }
            : session,
        ),
      )
    } catch (error) {
      console.error("Scraping error:", error)
      setError(error instanceof Error ? error.message : "Failed to scrape comments")
      setSessions((prev) =>
        prev.map((session) => (session.id === sessionId ? { ...session, status: "error" } : session)),
      )
    }
  }

  const handleStartLiveScraping = async () => {
    const session = sessions.find((s) => s.id === selectedSession)
    if (!session?.url) return

    setError("")
    setIsLiveScraping(true)

    // First, get initial comments
    await handleGetComments(selectedSession)

    setSessions((prev) =>
      prev.map((session) => (session.id === selectedSession ? { ...session, status: "live" } : session)),
    )

    // Start polling for new comments
    intervalRef.current = setInterval(async () => {
      try {
        const currentSession = sessions.find((s) => s.id === selectedSession)
        const lastCommentId = currentSession?.comments[0]?.id

        const response = await fetch("/api/scrape-live", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url: session.url,
            lastCommentId,
          }),
        })

        const data = await response.json()

        if (response.ok && data.comments?.length > 0) {
          setSessions((prev) =>
            prev.map((session) =>
              session.id === selectedSession
                ? {
                    ...session,
                    comments: [...data.comments, ...session.comments],
                    totalComments: session.totalComments + data.comments.length,
                  }
                : session,
            ),
          )

          // Auto-scroll to show new comments
          setTimeout(scrollToBottom, 100)
        }
      } catch (error) {
        console.error("Live scraping error:", error)
        setError("Failed to fetch live comments")
      }
    }, 5000) // Check for new comments every 5 seconds
  }

  const handleStopLiveScraping = () => {
    setIsLiveScraping(false)
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    setSessions((prev) =>
      prev.map((session) => (session.id === selectedSession ? { ...session, status: "completed" } : session)),
    )
  }

  const selectedSessionData = sessions.find((s) => s.id === selectedSession)

  useEffect(() => {
    if (isRealTimeMode && selectedSessionData?.status === "completed") {
      const interval = setInterval(() => {
        // Simulate new comments in real-time
        const newComment: Comment = {
          id: Date.now().toString(),
          username: `user_${Math.floor(Math.random() * 1000)}`,
          avatar: "/placeholder.svg?height=32&width=32",
          text: "New real-time comment!",
          timestamp: "now",
          likes: Math.floor(Math.random() * 10),
        }

        setSessions((prev) =>
          prev.map((session) =>
            session.id === selectedSession
              ? {
                  ...session,
                  comments: [newComment, ...session.comments],
                  totalComments: session.totalComments + 1,
                }
              : session,
          ),
        )
      }, 5000)

      return () => clearInterval(interval)
    }
  }, [isRealTimeMode, selectedSession, selectedSessionData?.status])

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [])

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold font-[family-name:var(--font-work-sans)]">TikTok Comment Scraper</h1>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              Real-Time Analytics Tool
            </Badge>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 py-8">
        {/* Error Display */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {error}
              <br />
              <span className="text-sm mt-2 block">
                Note: TikTok has anti-bot measures that may prevent scraping. Consider using TikTok's official API for
                production use.
              </span>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Input Section */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="font-[family-name:var(--font-work-sans)]">TikTok URLs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {sessions.map((session, index) => (
                  <div key={session.id} className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">URL {index + 1}</label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://www.tiktok.com/@user/live..."
                        value={session.url}
                        onChange={(e) => handleUrlChange(session.id, e.target.value)}
                        className="bg-input border-border"
                      />
                      <Button
                        onClick={() => handleGetComments(session.id)}
                        disabled={!session.url || session.status === "scraping"}
                        className="bg-primary hover:bg-primary/90"
                      >
                        {session.status === "scraping" ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    {session.status === "completed" && (
                      <Badge variant="outline" className="text-xs">
                        {session.totalComments} comments scraped
                      </Badge>
                    )}
                    {session.status === "live" && (
                      <Badge variant="default" className="text-xs bg-red-500 hover:bg-red-600">
                        🔴 LIVE - {session.totalComments} comments
                      </Badge>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Session Selector */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="font-[family-name:var(--font-work-sans)]">Active Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {sessions.map((session, index) => (
                    <Button
                      key={session.id}
                      variant={selectedSession === session.id ? "default" : "outline"}
                      className="w-full justify-start"
                      onClick={() => setSelectedSession(session.id)}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-2 h-2 rounded-full ${
                            session.status === "completed"
                              ? "bg-green-500"
                              : session.status === "scraping"
                                ? "bg-yellow-500"
                                : session.status === "live"
                                  ? "bg-red-500 animate-pulse"
                                  : session.status === "error"
                                    ? "bg-red-500"
                                    : "bg-gray-500"
                          }`}
                        />
                        Session {index + 1}
                        {session.totalComments > 0 && (
                          <Badge variant="secondary" className="ml-auto">
                            {session.totalComments}
                          </Badge>
                        )}
                      </div>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Comments Display */}
          <div className="lg:col-span-2">
            <Card className="bg-card border-border h-[800px] flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-[family-name:var(--font-work-sans)]">
                    Comments - Session {selectedSession}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {selectedSessionData?.status === "completed" || selectedSessionData?.status === "live" ? (
                      <Button
                        variant={isLiveScraping ? "destructive" : "default"}
                        size="sm"
                        onClick={isLiveScraping ? handleStopLiveScraping : handleStartLiveScraping}
                        disabled={!selectedSessionData?.url}
                      >
                        {isLiveScraping ? (
                          <>
                            <Square className="h-4 w-4 mr-2" />
                            Stop Live
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 mr-2" />
                            Start Live
                          </>
                        )}
                      </Button>
                    ) : null}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsRealTimeMode(!isRealTimeMode)}
                      className={isRealTimeMode ? "bg-primary/10 text-primary" : ""}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      {isRealTimeMode ? "Real-time ON" : "Real-time OFF"}
                    </Button>
                    <Button variant="outline" size="sm">
                      <Download className="h-4 w-4 mr-2" />
                      Export
                    </Button>
                  </div>
                </div>
                {selectedSessionData?.totalComments > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Showing {selectedSessionData.totalComments} comments
                    {selectedSessionData.status === "live" && (
                      <span className="text-red-500 ml-2 animate-pulse">● LIVE</span>
                    )}
                  </p>
                )}
              </CardHeader>
              <CardContent className="flex-1 p-0">
                <ScrollArea className="h-full px-6" ref={scrollAreaRef}>
                  {selectedSessionData?.status === "idle" && (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      <div className="text-center">
                        <Play className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>Enter a TikTok URL and click "Get Comments" to start</p>
                      </div>
                    </div>
                  )}

                  {selectedSessionData?.status === "scraping" && (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      <div className="text-center">
                        <RefreshCw className="h-12 w-12 mx-auto mb-4 animate-spin" />
                        <p>Scraping comments...</p>
                      </div>
                    </div>
                  )}

                  {(selectedSessionData?.status === "completed" || selectedSessionData?.status === "live") && (
                    <div className="space-y-4 py-4">
                      {selectedSessionData.comments.map((comment, index) => (
                        <div key={comment.id}>
                          <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={comment.avatar || "/placeholder.svg"} />
                              <AvatarFallback>{comment.username[0].toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="font-semibold text-sm text-foreground">{comment.username}</span>
                                {comment.badges?.map((badge, badgeIndex) => (
                                  <Badge key={badgeIndex} variant="secondary" className="text-xs bg-primary/20">
                                    {badge}
                                  </Badge>
                                ))}
                                <span className="text-xs text-muted-foreground">{comment.timestamp}</span>
                                {comment.likes && (
                                  <Badge variant="outline" className="text-xs">
                                    ❤️ {comment.likes}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-card-foreground break-words">{comment.text}</p>
                            </div>
                          </div>
                          {index < selectedSessionData.comments.length - 1 && <Separator className="my-2" />}
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
