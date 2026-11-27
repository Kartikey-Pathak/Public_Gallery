import { Suspense } from "react";
import { connection } from "next/server";
import { getPhotosCollection } from "@/lib/mongodb";
import PublicGalleryApp from "@/components/PublicGalleryApp";

async function loadInitialPhotos() {
  await connection();
  try {
    const collection = await getPhotosCollection();
    const docs = await collection
      .find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    return docs.map((doc) => ({
      id: doc._id.toString(),
      url: doc.url,
      publicId: doc.publicId,
      width: doc.width || 1200,
      height: doc.height || 900,
      author: doc.author || "Anonymous",
      caption: doc.caption || "",
      createdAt: doc.createdAt
        ? new Date(doc.createdAt).toISOString()
        : new Date().toISOString(),
      isStarter: false,
    }));
  } catch (error) {
    console.error("Failed to fetch initial photos from MongoDB:", error);
    return [];
  }
}

async function GalleryStream() {
  const photos = await loadInitialPhotos();
  return <PublicGalleryApp initialPhotos={photos} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<PublicGalleryApp initialPhotos={[]} />}>
      <GalleryStream />
    </Suspense>
  );
}
