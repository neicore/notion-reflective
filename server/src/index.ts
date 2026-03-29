import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { setupRouter } from './routes/setup.js'
import { chatRouter } from './routes/chat.js'
import { initRouter } from './routes/init.js'
import { analyzeRouter } from './routes/analyze.js'
import { summaryRouter } from './routes/summary.js'

const app = express()
app.use(cors({ origin: '*' })) // lock down in production
app.use(express.json())

app.use('/api/setup', setupRouter)
app.use('/api/chat', chatRouter)
app.use('/api/init', initRouter)
app.use('/api/analyze', analyzeRouter)
app.use('/api/summary', summaryRouter)

const PORT = process.env.PORT ?? 3000
app.listen(PORT, () => console.log(`Reflective server running on :${PORT}`))
