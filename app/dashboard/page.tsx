import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Brain } from 'lucide-react'
import UploadZone from '@/components/upload-zone'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import DocumentCard from '@/components/document-card'

export default async function Dashboard() {

  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    redirect('/auth/signin')
  }


  await connectDB()


  const rawDocuments = await DocumentModel.find({
    userId: (session.user as any).id,
  })
    .sort({ createdAt: -1 })
    .lean()


  const documents = JSON.parse(JSON.stringify(rawDocuments))


  return (

    <main className="min-h-screen bg-slate-950">


      {/* Header */}
      <header className="border-b border-slate-800 px-8 py-4 flex items-center justify-between">


        <div className="flex items-center gap-2">

          <Brain className="h-6 w-6 text-blue-400" />

          <span className="text-white font-semibold text-lg">
            DocuMind
          </span>

        </div>



        <div className="flex items-center gap-3">


          <a
            href="/chat"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg"
          >
            Ask Documents
          </a>



          <span className="text-slate-400 text-sm">

            {session.user?.email}

          </span>



          <img
            src={session.user?.image || ''}
            alt="profile"
            className="w-8 h-8 rounded-full"
          />


          <a
            href="/deadlines"
            className="bg-slate-700 hover:bg-slate-600 text-white text-sm px-4 py-2 rounded-lg"
          >
            📅 Deadlines
          </a>


        </div>


      </header>

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-6 py-12">


        <h2 className="text-xl font-semibold text-white mb-6">
          Upload a document
        </h2>


        <UploadZone />



        {documents.length > 0 && (

          <div className="mt-12">


            <h2 className="text-xl font-semibold text-white mb-6">

              Your documents

            </h2>



            <div className="space-y-4">


              {documents.map((doc: any) => (

                <DocumentCard
                  key={doc._id}
                  document={doc}
                />

              ))}


            </div>


          </div>

        )}


      </div>


    </main>

  )
}