import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { FileText, Brain, Search, Shield } from 'lucide-react'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-8 py-5 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Brain className="h-6 w-6 text-blue-400" />
          <span className="text-white font-semibold text-xl">DocuMind</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/auth/signin">
            <Button variant="ghost" className="text-slate-300 hover:text-white">
              Sign In
            </Button>
          </Link>
          <Link href="/auth/signin">
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              Get Started
            </Button>
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="flex flex-col items-center justify-center text-center px-6 py-24">
        <div className="inline-flex items-center gap-2 bg-blue-900/30 border border-blue-700/50 rounded-full px-4 py-1.5 mb-6">
          <span className="text-blue-400 text-sm font-medium">
            Powered by Gemini 2.0 + RAG Pipeline
          </span>
        </div>

        <h1 className="text-5xl md:text-6xl font-bold text-white max-w-3xl leading-tight mb-6">
          Understand Any Document
          <span className="text-blue-400"> Instantly</span>
        </h1>

        <p className="text-slate-400 text-lg max-w-xl mb-10 leading-relaxed">
          Upload contracts, legal agreements, financial reports, or any PDF.
          DocuMind reads, understands, and answers your questions using advanced
          AI — in seconds.
        </p>

        <div className="flex items-center gap-4">
          <Link href="/auth/signin">
            <Button
              size="lg"
              className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 text-base"
            >
              Start for Free
            </Button>
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 px-8 py-12 max-w-6xl mx-auto">
        {[
          {
            icon: <FileText className="h-6 w-6 text-blue-400" />,
            title: 'PDF & Image Upload',
            desc: 'Upload any document — contracts, reports, invoices. We handle PDFs and scanned images.',
          },
          {
            icon: <Brain className="h-6 w-6 text-purple-400" />,
            title: 'AI Summarization',
            desc: 'Get instant plain-language summaries powered by Gemini 2.0 Pro.',
          },
          {
            icon: <Search className="h-6 w-6 text-green-400" />,
            title: 'RAG-Powered Q&A',
            desc: 'Ask questions across multiple documents. Get grounded answers with source citations.',
          },
          {
            icon: <Shield className="h-6 w-6 text-orange-400" />,
            title: 'Secure & Private',
            desc: 'Your documents are encrypted and isolated. Only you can access your data.',
          },
        ].map((feature, i) => (
          <div
            key={i}
            className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 hover:border-slate-500 transition-colors"
          >
            <div className="mb-3">{feature.icon}</div>
            <h3 className="text-white font-semibold mb-2">{feature.title}</h3>
            <p className="text-slate-400 text-sm leading-relaxed">{feature.desc}</p>
          </div>
        ))}
      </section>

      {/* Footer */}
      <footer className="text-center py-8 text-slate-500 text-sm border-t border-slate-800">
        DocuMind © 2026 — Built with Next.js, MongoDB Atlas, Gemini AI
      </footer>
    </main>
  )
}