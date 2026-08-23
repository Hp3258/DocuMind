const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://documind_user:Q7WRcYCWXF3Um6gN@cluster0.bmp9fb4.mongodb.net/documind';

async function check() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected');
  
  const documents = await mongoose.connection.db.collection('documents').find({}).toArray();
  console.log('Documents:');
  documents.forEach(doc => {
    console.log(`- ID: ${doc._id}, Name: ${doc.fileName}, Status: ${doc.status}`);
  });

  const chunksCount = await mongoose.connection.db.collection('chunks').countDocuments({});
  console.log('Total chunks in DB:', chunksCount);

  for (const doc of documents) {
    const docChunks = await mongoose.connection.db.collection('chunks').countDocuments({ documentId: doc._id.toString() });
    console.log(`- Document ${doc.fileName} has ${docChunks} chunks`);
  }

  await mongoose.disconnect();
}

check().catch(console.error);
