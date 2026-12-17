
import { supabase } from '../../../lib/supabase'

const TABLE_MANGA = 'creator_manga'
const TABLE_CHAPTERS = 'creator_manga_chapters'
const TABLE_PAGES = 'creator_manga_pages'
const BUCKET = 'creator-manga'

const getUser = async () => {
  const { data, error } = await supabase.auth.getUser()

  if (error) throw error
  if (!data.user) throw new Error('You must be signed in.')

  return data.user
}

const uploadImage = async (file, path) => {
  if (!file) throw new Error('Please select an image.')

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Only JPG, PNG, and WebP images are supported.')
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Images must be 10 MB or smaller.')
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    })

  if (error) throw error

  return path
}

const getSignedImageUrl = async (path, expiresIn = 3600) => {
  if (!path) return null

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, expiresIn)

  if (error) throw error

  return data.signedUrl
}

const listMyManga = async () => {
  const user = await getUser()

  const { data, error } = await supabase
    .from(TABLE_MANGA)
    .select('*')
    .eq('creator_id', user.id)
    .order('updated_at', { ascending: false })

  if (error) throw error

  return Promise.all(
    (data || []).map(async (manga) => ({
      ...manga,
      cover_url: manga.cover_path
        ? await getSignedImageUrl(manga.cover_path)
        : null,
    }))
  )
}

const getManga = async (mangaId) => {
  const { data, error } = await supabase
    .from(TABLE_MANGA)
    .select('*')
    .eq('id', mangaId)
    .single()

  if (error) throw error

  return {
    ...data,
    cover_url: data.cover_path
      ? await getSignedImageUrl(data.cover_path)
      : null,
  }
}

const createManga = async ({
  title,
  description = '',
  genres = [],
  status = 'draft',
}) => {
  const user = await getUser()

  if (!title?.trim()) {
    throw new Error('Manga title is required.')
  }

  const { data, error } = await supabase
    .from(TABLE_MANGA)
    .insert({
      creator_id: user.id,
      title: title.trim(),
      description: description.trim(),
      genres,
      status,
    })
    .select()
    .single()

  if (error) throw error

  return data
}

const updateManga = async (mangaId, updates) => {
  const user = await getUser()

  const allowedUpdates = {}

  if (updates.title !== undefined) {
    if (!updates.title.trim()) {
      throw new Error('Manga title is required.')
    }

    allowedUpdates.title = updates.title.trim()
  }

  if (updates.description !== undefined) {
    allowedUpdates.description = updates.description.trim()
  }

  if (updates.genres !== undefined) {
    allowedUpdates.genres = updates.genres
  }

  if (updates.status !== undefined) {
    allowedUpdates.status = updates.status
  }

  if (updates.cover_path !== undefined) {
    allowedUpdates.cover_path = updates.cover_path
  }

  const { data, error } = await supabase
    .from(TABLE_MANGA)
    .update(allowedUpdates)
    .eq('id', mangaId)
    .eq('creator_id', user.id)
    .select()
    .single()

  if (error) throw error

  return data
}

const uploadMangaCover = async (mangaId, file) => {
  const user = await getUser()

  const extension = file.name.split('.').pop()?.toLowerCase() || 'webp'
  const path = `${user.id}/manga/${mangaId}/cover.${extension}`

  await uploadImage(file, path)

  return updateManga(mangaId, {
    cover_path: path,
  })
}

const listChapters = async (mangaId) => {
  const { data, error } = await supabase
    .from(TABLE_CHAPTERS)
    .select('*')
    .eq('manga_id', mangaId)
    .order('chapter_number', { ascending: true })

  if (error) throw error

  return data || []
}

const createChapter = async ({
  mangaId,
  chapterNumber,
  title,
  status = 'draft',
}) => {
  const user = await getUser()

  if (!Number.isFinite(Number(chapterNumber)) || Number(chapterNumber) <= 0) {
    throw new Error('Enter a valid chapter number.')
  }

  const { data, error } = await supabase
    .from(TABLE_CHAPTERS)
    .insert({
      manga_id: mangaId,
      creator_id: user.id,
      chapter_number: Number(chapterNumber),
      title: title?.trim() || `Chapter ${chapterNumber}`,
      status,
    })
    .select()
    .single()

  if (error) throw error

  return data
}

const updateChapter = async (chapterId, updates) => {
  const user = await getUser()

  const allowedUpdates = {}

  if (updates.title !== undefined) {
    allowedUpdates.title = updates.title.trim()
  }

  if (updates.chapter_number !== undefined) {
    allowedUpdates.chapter_number = Number(updates.chapter_number)
  }

  if (updates.status !== undefined) {
    allowedUpdates.status = updates.status
  }

  const { data, error } = await supabase
    .from(TABLE_CHAPTERS)
    .update(allowedUpdates)
    .eq('id', chapterId)
    .eq('creator_id', user.id)
    .select()
    .single()

  if (error) throw error

  return data
}

const uploadChapterPage = async (chapterId, file, pageNumber) => {
  const user = await getUser()

  if (!Number.isInteger(Number(pageNumber)) || Number(pageNumber) < 1) {
    throw new Error('Page number must be a positive integer.')
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || 'webp'
  const path = `${user.id}/chapters/${chapterId}/page-${String(pageNumber).padStart(3, '0')}.${extension}`

  await uploadImage(file, path)

  const { data, error } = await supabase
    .from(TABLE_PAGES)
    .upsert(
      {
        chapter_id: chapterId,
        creator_id: user.id,
        page_number: Number(pageNumber),
        image_path: path,
      },
      {
        onConflict: 'chapter_id,page_number',
      }
    )
    .select()
    .single()

  if (error) throw error

  return data
}

const listChapterPages = async (chapterId) => {
  const { data, error } = await supabase
    .from(TABLE_PAGES)
    .select('*')
    .eq('chapter_id', chapterId)
    .order('page_number', { ascending: true })

  if (error) throw error

  return Promise.all(
    (data || []).map(async (page) => ({
      ...page,
      image_url: await getSignedImageUrl(page.image_path),
    }))
  )
}

const deleteChapterPage = async (pageId) => {
  const user = await getUser()

  const { data: page, error: fetchError } = await supabase
    .from(TABLE_PAGES)
    .select('*')
    .eq('id', pageId)
    .eq('creator_id', user.id)
    .single()

  if (fetchError) throw fetchError

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .remove([page.image_path])

  if (storageError) throw storageError

  const { error } = await supabase
    .from(TABLE_PAGES)
    .delete()
    .eq('id', pageId)
    .eq('creator_id', user.id)

  if (error) throw error

  return true
}

const publishManga = async (mangaId) => {
  const user = await getUser()

  const { data: manga, error: mangaError } = await supabase
    .from(TABLE_MANGA)
    .select('id,title,cover_path')
    .eq('id', mangaId)
    .eq('creator_id', user.id)
    .single()

  if (mangaError) throw mangaError

  if (!manga.title?.trim()) {
    throw new Error('Add a title before publishing.')
  }

  if (!manga.cover_path) {
    throw new Error('Upload a cover before publishing.')
  }

  const { data, error } = await supabase
    .from(TABLE_MANGA)
    .update({ status: 'published' })
    .eq('id', mangaId)
    .eq('creator_id', user.id)
    .select()
    .single()

  if (error) throw error

  return data
}

const unpublishManga = (mangaId) =>
  updateManga(mangaId, { status: 'draft' })

const deleteManga = async (mangaId) => {
  const user = await getUser()

  const { data: manga, error: fetchError } = await supabase
    .from(TABLE_MANGA)
    .select('id')
    .eq('id', mangaId)
    .eq('creator_id', user.id)
    .single()

  if (fetchError) throw fetchError

  const { error } = await supabase
    .from(TABLE_MANGA)
    .delete()
    .eq('id', manga.id)
    .eq('creator_id', user.id)

  if (error) throw error

  return true
}

const creatorMangaService = {
  listMyManga,
  getManga,
  createManga,
  updateManga,
  uploadMangaCover,
  getSignedImageUrl,
  listChapters,
  createChapter,
  updateChapter,
  uploadChapterPage,
  listChapterPages,
  deleteChapterPage,
  publishManga,
  unpublishManga,
  deleteManga,
}

export default creatorMangaService
