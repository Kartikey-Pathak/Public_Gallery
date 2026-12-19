import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getPhotosCollection } from "@/lib/mongodb";
import { uploadPhotoBuffer } from "@/lib/cloudinary";

const MAX_FILE_SIZE = 12 * 1024 * 1024; // 12 MB
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|tiff?)$/i;

function serializePhoto(doc) {
  return {
    id: doc._id.toString(),
    url: doc.url,
    publicId: doc.publicId,
    width: doc.width || 1200,
    height: doc.height || 900,
    author: doc.author || "Anonymous",
    caption: doc.caption || "",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    isStarter: false,
  };
}

export async function GET() {
  try {
    const collection = await getPhotosCollection();
    const docs = await collection
      .find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    return NextResponse.json(
      { photos: docs.map(serializePhoto) },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/photos error:", error);
    return NextResponse.json(
      { error: "Unable to load gallery frames." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    const isImageMime = Boolean(file.type && file.type.startsWith("image/"));
    const isUnknownMime =
      !file.type || file.type === "application/octet-stream";
    const isImageExt = Boolean(file.name && IMAGE_EXT_RE.test(file.name));

    if (!isImageMime && !(isUnknownMime && isImageExt)) {
      return NextResponse.json(
        { error: "Only image files are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image exceeds the 12 MB size limit." },
        { status: 400 }
      );
    }

    const rawAuthor = formData.get("author");
    const rawCaption = formData.get("caption");

    const author =
      typeof rawAuthor === "string" && rawAuthor.trim()
        ? rawAuthor.trim().slice(0, 40)
        : "Anonymous";
    const caption =
      typeof rawCaption === "string" ? rawCaption.trim().slice(0, 120) : "";

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploadResult = await uploadPhotoBuffer(buffer);

    if (!uploadResult?.secure_url) {
      return NextResponse.json(
        { error: "Cloudinary upload failed to return a URL." },
        { status: 502 }
      );
    }

    const doc = {
      url: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      width: uploadResult.width || 1200,
      height: uploadResult.height || 900,
      author,
      caption,
      createdAt: new Date(),
    };

    const collection = await getPhotosCollection();
    const insertResult = await collection.insertOne(doc);

    try {
      revalidatePath("/");
    } catch (revalError) {
      console.warn("revalidatePath('/') warning:", revalError);
    }

    return NextResponse.json(
      {
        photo: serializePhoto({
          ...doc,
          _id: insertResult.insertedId,
        }),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/photos error:", error);
    return NextResponse.json(
      { error: "Failed to save image." },
      { status: 500 }
    );
  }
}
