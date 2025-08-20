export async function POST(request: Request) {
  try {
    const { url } = await request.json()

    if (!url) {
      return Response.json({ error: "URL is required" }, { status: 400 })
    }

    // Fetch the TikTok page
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

    // Updated regex to match the actual structure: <div class="w-full pt-4" data-index="...">
    const commentContainerRegex = /<div[^>]*class="w-full pt-4"[^>]*data-index="(\d+)"[^>]*>(.*?)(?=<div[^>]*class="w-full pt-4"[^>]*data-index="|$)/gs
    let containerMatch

    while ((containerMatch = commentContainerRegex.exec(html)) !== null) {
      const dataIndex = containerMatch[1]
      const containerHtml = containerMatch[2]

      // Look for chat-message elements within the container
      const chatMessageRegex = /<div[^>]*data-e2e="chat-message"[^>]*>(.*?)(?=<\/div>\s*<\/div>\s*$)/s
      const chatMatch = chatMessageRegex.exec(containerHtml)

      if (chatMatch) {
        const messageHtml = chatMatch[1]

        // Extract avatar - look for img with tiktokcdn in src
        const avatarRegex = /<img[^>]*src="([^"]*tiktokcdn[^"]*)"[^>]*>/
        const avatarMatch = avatarRegex.exec(messageHtml)
        const avatar = avatarMatch ? avatarMatch[1].replace(/&amp;/g, '&') : ""

        // Extract username from data-e2e="message-owner-name" with title attribute
        const usernameRegex = /<div[^>]*data-e2e="message-owner-name"[^>]*title="([^"]*)"[^>]*>/
        const usernameMatch = usernameRegex.exec(messageHtml)
        const username = usernameMatch ? usernameMatch[1] : ""

        // Extract comment text from the last div with "w-full break-words align-middle"
        const textRegex = /<div[^>]*class="w-full break-words align-middle"[^>]*>([^<]*)<\/div>/
        const textMatch = textRegex.exec(messageHtml)
        const text = textMatch ? textMatch[1].trim() : ""

        // Extract badges with improved patterns
        const badges = []

        // Level badge - look for spans with blue background and numbers
        const levelBadgeRegex = /<span[^>]*style="background-color: rgba\(71, 126, 255[^"]*"[^>]*>.*?<span[^>]*class="[^"]*text-ConstTextInverse[^"]*"[^>]*>(\d+)<\/span>/s
        const levelMatch = levelBadgeRegex.exec(messageHtml)
        if (levelMatch) {
          badges.push({
            type: "level",
            value: levelMatch[1],
            color: "blue",
          })
        }

        // Top gifter badge - look for pink background with "No. X" pattern
        const topGifterRegex = /<span[^>]*style="background-color: rgba\(254, 44, 85[^"]*"[^>]*>.*?<span[^>]*class="[^"]*text-ConstTextInverse[^"]*"[^>]*>(No\. \d+)<\/span>/s
        const gifterMatch = topGifterRegex.exec(messageHtml)
        if (gifterMatch) {
          badges.push({
            type: "top_gifter",
            value: gifterMatch[1],
            color: "pink",
          })
        }

        // Fan badge - look for orange background with fan badge icon
        const fanBadgeRegex = /<span[^>]*style="background-color: rgba\(255, 94, 58[^"]*"[^>]*>.*?fans_badge_icon/s
        if (fanBadgeRegex.test(messageHtml)) {
          badges.push({
            type: "fan",
            value: "Fan",
            color: "orange",
          })
        }

        // Additional badge types you might encounter
        // Moderator badge
        const modBadgeRegex = /<span[^>]*style="background-color: rgba\(0, 255, 127[^"]*"[^>]*>/s
        if (modBadgeRegex.test(messageHtml)) {
          badges.push({
            type: "moderator",
            value: "Mod",
            color: "green",
          })
        }

        // VIP badge
        const vipBadgeRegex = /<span[^>]*style="background-color: rgba\(255, 215, 0[^"]*"[^>]*>/s
        if (vipBadgeRegex.test(messageHtml)) {
          badges.push({
            type: "vip",
            value: "VIP",
            color: "gold",
          })
        }

        if (username || text) { // Allow comments with just username or just text
          comments.push({
            id: `${dataIndex}-${Date.now()}-${Math.random()}`,
            dataIndex: parseInt(dataIndex),
            username: username || "Unknown",
            text: text || "",
            avatar,
            badges,
            timestamp: new Date().toISOString(),
          })
        }
      }
    }

    // Sort comments by data-index to maintain chronological order
    comments.sort((a, b) => a.dataIndex - b.dataIndex)

    return Response.json({
      comments,
      total: comments.length,
      url,
      debug: {
        htmlLength: html.length,
        foundContainers: comments.length,
      }
    })
  } catch (error) {
    console.error("Scraping error:", error)
    return Response.json(
      {
        error: "Failed to scrape comments",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}