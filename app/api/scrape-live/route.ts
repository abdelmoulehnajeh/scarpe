export async function POST(request: Request) {
  try {
    const { url, lastIndex = 0 } = await request.json()

    if (!url) {
      return Response.json({ error: "URL is required" }, { status: 400 })
    }

    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        "Accept-Encoding": "gzip, deflate, br",
        DNT: "1",
        Connection: "keep-alive",
        "Upgrade-Insecure-Requests": "1",
      },
    })

    if (!response.ok) {
      return Response.json({ error: "Failed to fetch TikTok page" }, { status: 500 })
    }

    const html = await response.text()
    const comments = []

    const commentContainerRegex = /<div[^>]*data-index="(\d+)"[^>]*>(.*?)<\/div>\s*(?=<div[^>]*data-index="|$)/gs
    let containerMatch

    while ((containerMatch = commentContainerRegex.exec(html)) !== null) {
      const dataIndex = Number.parseInt(containerMatch[1])
      const containerHtml = containerMatch[2]

      // Only get new comments (index greater than lastIndex)
      if (dataIndex > lastIndex) {
        // Look for chat-message elements within the container
        const chatMessageRegex = /<div[^>]*data-e2e="chat-message"[^>]*>(.*?)<\/div>\s*<\/div>\s*<\/div>/s
        const chatMatch = chatMessageRegex.exec(containerHtml)

        if (chatMatch) {
          const messageHtml = chatMatch[1]

          // Extract avatar
          const avatarRegex = /<img[^>]*src="([^"]*tiktokcdn[^"]*)"[^>]*>/
          const avatarMatch = avatarRegex.exec(messageHtml)
          const avatar = avatarMatch ? avatarMatch[1] : ""

          // Extract username from data-e2e="message-owner-name" with title attribute
          const usernameRegex = /<div[^>]*data-e2e="message-owner-name"[^>]*title="([^"]*)"[^>]*>([^<]*)<\/div>/
          const usernameMatch = usernameRegex.exec(messageHtml)
          const username = usernameMatch ? usernameMatch[1] || usernameMatch[2] : ""

          // Extract comment text from div with "w-full break-words align-middle"
          const textRegex = /<div[^>]*class="[^"]*w-full break-words align-middle[^"]*"[^>]*>([^<]*)<\/div>/
          const textMatch = textRegex.exec(messageHtml)
          const text = textMatch ? textMatch[1].trim() : ""

          // Extract badges
          const badges = []

          // Level badge with number
          const levelBadgeRegex =
            /<span[^>]*style="background-color: rgba\(71, 126, 255[^"]*"[^>]*>.*?<span[^>]*>(\d+)<\/span>/
          const levelMatch = levelBadgeRegex.exec(messageHtml)
          if (levelMatch) {
            badges.push({
              type: "level",
              value: levelMatch[1],
              color: "blue",
            })
          }

          // Top gifter badge
          const topGifterRegex =
            /<span[^>]*style="background-color: rgba\(254, 44, 85[^"]*"[^>]*>.*?<span[^>]*>(No\. \d+)<\/span>/
          const gifterMatch = topGifterRegex.exec(messageHtml)
          if (gifterMatch) {
            badges.push({
              type: "top_gifter",
              value: gifterMatch[1],
              color: "pink",
            })
          }

          // Fan badge
          const fanBadgeRegex = /<span[^>]*style="background-color: rgba\(255, 94, 58[^"]*"[^>]*>.*?fans_badge_icon/
          if (fanBadgeRegex.test(messageHtml)) {
            badges.push({
              type: "fan",
              value: "Fan",
              color: "orange",
            })
          }

          if (username && text) {
            comments.push({
              id: `${dataIndex}-${Date.now()}`,
              username,
              text,
              avatar,
              badges,
              timestamp: new Date().toISOString(),
              dataIndex,
            })
          }
        }
      }
    }

    // Sort comments by data-index to maintain order
    comments.sort((a, b) => (a.dataIndex || 0) - (b.dataIndex || 0))

    return Response.json({
      comments,
      total: comments.length,
      url,
      lastIndex: comments.length > 0 ? Math.max(...comments.map((c) => c.dataIndex || 0)) : lastIndex,
    })
  } catch (error) {
    console.error("Live scraping error:", error)
    return Response.json(
      {
        error: "Failed to scrape live comments",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
