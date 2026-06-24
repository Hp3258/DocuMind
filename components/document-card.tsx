'use client'

import { useEffect, useState } from 'react'
import { FileText, Loader2, AlertCircle, CheckCircle2, Link } from 'lucide-react'

export default function DocumentCard({ document }: { document: any }) {
  const [recommendations, setRecommendations] = useState<any[]>([])
  const [loadingRecs, setLoadingRecs] = useState(false)

  const [language, setLanguage] = useState<'english' | 'hindi'>('english')
  const [hindiSummary, setHindiSummary] = useState('')
  const [loadingHindi, setLoadingHindi] = useState(false)

  let parsedSummary: any = null

  if (document.status === 'ready' && document.summary) {
    try {
      parsedSummary = JSON.parse(document.summary)
    } catch {
      parsedSummary = null
    }
  }


  useEffect(() => {
    if (document.status === 'ready') {
      setLoadingRecs(true)

      fetch(`/api/recommendations?documentId=${document._id}`)
        .then(res => res.json())
        .then(data => {
          setRecommendations(data.recommendations || [])
        })
        .catch(() => setRecommendations([]))
        .finally(() => setLoadingRecs(false))
    }
  }, [document._id, document.status])


  const translateHindi = async () => {

    if (hindiSummary) {
      setLanguage('hindi')
      return
    }

    setLoadingHindi(true)
    setLanguage('hindi')

    try {

      const res = await fetch('/api/translate',{
        method:'POST',
        headers:{
          'Content-Type':'application/json'
        },
        body:JSON.stringify({
          summary: parsedSummary.summary
        })
      })

      const data = await res.json()

      setHindiSummary(data.hindi)

    } catch {

      setHindiSummary("Translation failed")

    } finally {

      setLoadingHindi(false)

    }

  }



  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">


      {/* Header */}

      <div className="flex items-start justify-between mb-3">

        <div className="flex items-center gap-2">

          <FileText className="h-5 w-5 text-slate-500"/>

          <span className="text-white font-medium">
            {document.fileName}
          </span>

        </div>



        {document.status === 'processing' && (
          <span className="flex gap-1 text-yellow-400 text-xs">
            <Loader2 className="h-3 w-3 animate-spin"/>
            Processing
          </span>
        )}



        {document.status === 'ready' && (
          <span className="flex gap-1 text-green-400 text-xs">
            <CheckCircle2 className="h-3 w-3"/>
            Ready
          </span>
        )}



        {document.status === 'failed' && (
          <span className="flex gap-1 text-red-400 text-xs">
            <AlertCircle className="h-3 w-3"/>
            Failed
          </span>
        )}

      </div>





      {parsedSummary && (

        <div className="space-y-3">


          <div className="flex gap-2">

            <button
            onClick={()=>setLanguage('english')}
            className={`text-xs px-2 py-1 rounded ${
              language==='english'
              ? 'bg-blue-600 text-white'
              :'bg-slate-700 text-slate-400'
            }`}
            >
              EN
            </button>


            <button
            onClick={translateHindi}
            className={`text-xs px-2 py-1 rounded ${
              language==='hindi'
              ? 'bg-orange-600 text-white'
              :'bg-slate-700 text-slate-400'
            }`}
            >
              हिं
            </button>


          </div>





          <span className="inline-block bg-blue-900/30 text-blue-400 text-xs px-2 py-1 rounded">

            {parsedSummary.documentType}

          </span>



          <p className="text-slate-300 text-sm">

            {
              language==='hindi'
              ?
              loadingHindi
                ? "Translating..."
                :
                hindiSummary || parsedSummary.summary
              :
              parsedSummary.summary
            }

          </p>




          {parsedSummary.keyDates?.length > 0 && (

            <div className="text-xs text-slate-400">

              <b className="text-slate-300">
                Key dates:
              </b>

              {parsedSummary.keyDates.join(', ')}

            </div>

          )}






          {parsedSummary.keyPoints?.length > 0 && (

            <div>

              <p className="text-xs text-slate-300">
                Key points:
              </p>


              <ul>

                {parsedSummary.keyPoints.map(
                  (point:string,i:number)=>(

                  <li
                  key={i}
                  className="text-xs text-slate-400 flex gap-2"
                  >

                    <span className="text-blue-400">
                      •
                    </span>

                    {point}

                  </li>

                ))}

              </ul>


            </div>

          )}



        </div>

      )}







      {document.status==='failed' && (

        <p className="text-red-400 text-sm">

          Processing failed. Try re-uploading this document.

        </p>

      )}







      {/* Recommendations */}

      {document.status==='ready' && (

        <div className="mt-4 pt-4 border-t border-slate-800">


          {
          loadingRecs

          ?

          <p className="text-slate-500 text-xs">
            Finding similar documents...
          </p>


          :

          recommendations.length > 0 && (

          <>

          <p className="text-xs text-slate-400 mb-2">
            Similar documents:
          </p>


          <div className="flex flex-wrap gap-2">

          {
          recommendations.map((rec:any)=>(

            <span
            key={rec._id}
            className="flex gap-1 bg-slate-800 text-slate-300 text-xs px-2 py-1 rounded"
            >

              <Link className="h-3 w-3 text-blue-400"/>

              {rec.fileName}

            </span>

          ))
          }


          </div>

          </>

          )

          }



        </div>

      )}



    </div>
  )
}