import mongoose from 'mongoose'

export async function connectToDatabase(mongodbUri) {
  mongoose.set('strictQuery', true)
  await mongoose.connect(mongodbUri)
}
