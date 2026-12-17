
import { supabase } from '../../lib/supabase'

const BUCKET = 'manga-pages'
const SIGNED_URL_EXPIRY = 60 * 60
const MAX_FILE_SIZE = 15 * 1024 * 1024
const MAX_UPLOAD_COUNT = 1000
const STORAGE_LIST_LIMIT = 1000

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]

const getCurrentUser = async () => {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error) throw error

  if (!user) {
    throw new Error('Please sign in to manage manga pages.')
  }

  return user
}

const sanitizeFileName = (name = 'page.jpg') =>
  name
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120) || 'page.jpg'

const validateMangaChapter = (mangaId, chapter) => {
  if (
    !Number.isInteger(Number(mangaId)) ||
    Number(mangaId) <= 0
  ) {
    throw new Error('A valid manga ID is required.')
  }

  if (
    !Number.isInteger(Number(chapter)) ||
    Number(chapter) <= 0
  ) {
    throw new Error('A valid chapter number is required.')
  }
}

const getFolderPath = (userId, mangaId, chapter) =>
  `${userId}/${Number(mangaId)}/${Number(chapter)}`

const validateImageFile = (file) => {
  if (!file) {
    throw new Error('Choose an image file.')
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(
      'Supported formats: JPG, PNG, WEBP, and AVIF.',
    )
  }

  if (file.size <= 0) {
    throw new Error('The selected image is empty.')
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Each page must be 15 MB or smaller.')
  }
}

const validateStoragePath = async (path) => {
  if (!path || typeof path !== 'string') {
    throw new Error('Storage path is required.')
  }

  const user = await getCurrentUser()

  if (!path.startsWith(`${user.id}/`)) {
    throw new Error(
      'You cannot access another user’s private manga pages.',
    )
  }

  return user
}

const uploadMangaPage = async ({
  mangaId,
  chapter,
  file,
  pageNumber,
}) => {
  validateMangaChapter(mangaId, chapter)
  validateImageFile(file)

  const user = await getCurrentUser()
  const page = Number(pageNumber)

  if (!Number.isInteger(page) || page <= 0) {
    throw new Error('A valid page number is required.')
  }

  const folder = getFolderPath(user.id, mangaId, chapter)

  const fileName =
    `${String(page).padStart(5, '0')}_` +
    sanitizeFileName(file.name)

  const filePath = `${folder}/${fileName}`

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: true,
    })

  if (error) throw error

  return {
    path: data.path,
    fullPath: data.fullPath,
    fileName,
    mangaId: Number(mangaId),
    chapter: Number(chapter),
    pageNumber: page,
  }
}

const uploadMangaPages = async ({
  mangaId,
  chapter,
  files,
  onProgress,
}) => {
  validateMangaChapter(mangaId, chapter)

  if (!files?.length) {
    throw new Error('Select at least one manga page.')
  }

  if (files.length > MAX_UPLOAD_COUNT) {
    throw new Error('Too many pages selected at once.')
  }

  for (const file of files) {
    validateImageFile(file)
  }

  await getCurrentUser()

  const uploaded = []

  for (let index = 0; index < files.length; index += 1) {
    const result = await uploadMangaPage({
      mangaId,
      chapter,
      file: files[index],
      pageNumber: index + 1,
    })

    uploaded.push(result)

    onProgress?.({
      completed: index + 1,
      total: files.length,
      percentage: Math.round(
        ((index + 1) / files.length) * 100,
      ),
    })
  }

  return uploaded
}

const listMangaChapterPages = async ({
  mangaId,
  chapter,
}) => {
  validateMangaChapter(mangaId, chapter)

  const user = await getCurrentUser()

  const folder = getFolderPath(
    user.id,
    mangaId,
    chapter,
  )

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list(folder, {
      limit: STORAGE_LIST_LIMIT,
      sortBy: {
        column: 'name',
        order: 'asc',
      },
    })

  if (error) throw error

  return (data || [])
    .filter((item) => item.name && item.id)
    .filter((item) => !item.name.startsWith('.'))
    .filter((item) => item.name.includes('.'))
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    )
    .map((item) => ({
      name: item.name,
      path: `${folder}/${item.name}`,
      id: item.id,
      metadata: item.metadata || {},
    }))
}

const getMangaPageSignedUrl = async (path) => {
  await validateStoragePath(path)

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_EXPIRY)

  if (error) throw error

  if (!data?.signedUrl) {
    throw new Error('Could not generate a signed page URL.')
  }

  return data.signedUrl
}

const getMangaChapterPageUrls = async ({
  mangaId,
  chapter,
}) => {
  const pages = await listMangaChapterPages({
    mangaId,
    chapter,
  })

  return Promise.all(
    pages.map(async (item, index) => {
      const signedUrl = await getMangaPageSignedUrl(
        item.path,
      )

      return {
        ...item,
        pageNumber: index + 1,
        url: signedUrl,
        signedUrl,
      }
    }),
  )
}

/* Reader compatibility method */
const getChapterPages = async (mangaId, chapter) => {
  return getMangaChapterPageUrls({
    mangaId,
    chapter,
  })
}

const deleteMangaPage = async (path) => {
  await validateStoragePath(path)

  const { error } = await supabase.storage
    .from(BUCKET)
    .remove([path])

  if (error) throw error

  return true
}

const deleteMangaChapterPages = async ({
  mangaId,
  chapter,
}) => {
  const pages = await listMangaChapterPages({
    mangaId,
    chapter,
  })

  if (!pages.length) {
    return true
  }

  const user = await getCurrentUser()

  const folder = getFolderPath(
    user.id,
    mangaId,
    chapter,
  )

  if (!pages.every((item) => item.path.startsWith(`${folder}/`))) {
    throw new Error('Invalid chapter page path.')
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .remove(pages.map((item) => item.path))

  if (error) throw error

  return true
}

const mangaStorageService = {
  uploadMangaPage,
  uploadMangaPages,
  listMangaChapterPages,
  getMangaPageSignedUrl,
  getMangaChapterPageUrls,
  getChapterPages,
  deleteMangaPage,
  deleteMangaChapterPages,
}

export {
  uploadMangaPage,
  uploadMangaPages,
  listMangaChapterPages,
  getMangaPageSignedUrl,
  getMangaChapterPageUrls,
  getChapterPages,
  deleteMangaPage,
  deleteMangaChapterPages,
}

export default mangaStorageService
