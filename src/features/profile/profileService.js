
import { supabase } from '../../lib/supabase'

const PROFILE_TABLE = 'profiles'

const getClient = () => {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Check your .env file.',
    )
  }

  return supabase
}

const normalizeProfile = (profile) => {
  if (!profile) return null

  const username = profile.username || ''
  const displayName =
    profile.display_name ??
    profile.displayName ??
    username

  const avatarUrl =
    profile.avatar_url ??
    profile.avatarUrl ??
    null

  const bannerUrl =
    profile.banner_url ??
    profile.bannerUrl ??
    null

  const favoriteAnime =
    profile.favorite_anime ??
    profile.favoriteAnime ??
    ''

  return {
    ...profile,

    id: profile.id,
    username,

    displayName,
    display_name: displayName,

    avatarUrl,
    avatar_url: avatarUrl,

    bannerUrl,
    banner_url: bannerUrl,

    bio: profile.bio ?? '',
    website: profile.website ?? '',

    favoriteAnime,
    favorite_anime: favoriteAnime,

    createdAt: profile.created_at || null,
    updatedAt: profile.updated_at || null,
  }
}

const getUserMetadata = (user) =>
  user?.user_metadata || {}

const getUsername = (user, initialData = {}) => {
  const metadata = getUserMetadata(user)

  const suppliedUsername =
    initialData.username ??
    user?.username ??
    metadata.username

  if (
    typeof suppliedUsername === 'string' &&
    suppliedUsername.trim()
  ) {
    return suppliedUsername.trim()
  }

  const emailPrefix = user?.email?.split('@')[0]

  if (emailPrefix?.trim()) {
    return `${emailPrefix.trim()}-${user.id.slice(0, 6)}`
  }

  return `user-${user.id.slice(0, 8)}`
}

const buildProfileData = (user, initialData = {}) => {
  const metadata = getUserMetadata(user)
  const username = getUsername(user, initialData)

  return {
    id: user.id,

    username,

    display_name:
      initialData.display_name ??
      initialData.displayName ??
      user?.name ??
      metadata.display_name ??
      metadata.full_name ??
      username,

    avatar_url:
      initialData.avatar_url ??
      initialData.avatarUrl ??
      user?.avatarUrl ??
      metadata.avatar_url ??
      metadata.picture ??
      null,

    banner_url:
      initialData.banner_url ??
      initialData.bannerUrl ??
      null,

    bio: initialData.bio ?? '',
    website: initialData.website ?? '',

    favorite_anime:
      initialData.favorite_anime ??
      initialData.favoriteAnime ??
      user?.favoriteAnime ??
      metadata.favorite_anime ??
      '',

    updated_at: new Date().toISOString(),
  }
}

const PROFILE_FIELD_MAP = {
  username: 'username',

  displayName: 'display_name',
  display_name: 'display_name',

  avatarUrl: 'avatar_url',
  avatar_url: 'avatar_url',

  bannerUrl: 'banner_url',
  banner_url: 'banner_url',

  bio: 'bio',
  website: 'website',

  favoriteAnime: 'favorite_anime',
  favorite_anime: 'favorite_anime',
}

const profileService = {
  async getProfile(userId) {
    try {
      const client = getClient()

      if (!userId) {
        throw new Error('A user ID is required.')
      }

      const { data, error } = await client
        .from(PROFILE_TABLE)
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) throw error

      return {
        data: normalizeProfile(data),
        error: null,
      }
    } catch (error) {
      return {
        data: null,
        error,
      }
    }
  },

  async createProfile(user, initialData = {}) {
    try {
      const client = getClient()

      if (!user?.id) {
        throw new Error('A valid user is required.')
      }

      const profileData = buildProfileData(
        user,
        initialData,
      )

      const { data, error } = await client
        .from(PROFILE_TABLE)
        .upsert(profileData, {
          onConflict: 'id',
        })
        .select('*')
        .single()

      if (error) throw error

      return {
        data: normalizeProfile(data),
        error: null,
      }
    } catch (error) {
      return {
        data: null,
        error,
      }
    }
  },

  async getOrCreateProfile(user) {
    try {
      if (!user?.id) {
        throw new Error('A valid user is required.')
      }

      const existing = await this.getProfile(user.id)

      if (existing.error) {
        throw existing.error
      }

      if (existing.data) {
        return existing
      }

      return await this.createProfile(user)
    } catch (error) {
      return {
        data: null,
        error,
      }
    }
  },

  async updateProfile(userId, profileData = {}) {
    try {
      const client = getClient()

      if (!userId) {
        throw new Error('A user ID is required.')
      }

      if (
        !profileData ||
        typeof profileData !== 'object' ||
        Array.isArray(profileData)
      ) {
        throw new Error('Valid profile data is required.')
      }

      const updates = {}

      for (const [key, value] of Object.entries(profileData)) {
        const column = PROFILE_FIELD_MAP[key]

        if (!column || value === undefined) {
          continue
        }

        if (
          column === 'username' &&
          typeof value === 'string'
        ) {
          const trimmedUsername = value.trim()

          if (!trimmedUsername) {
            throw new Error('Username cannot be empty.')
          }

          updates[column] = trimmedUsername
        } else {
          updates[column] = value
        }
      }

      if (Object.keys(updates).length === 0) {
        return await this.getProfile(userId)
      }

      updates.updated_at = new Date().toISOString()

      const { data, error } = await client
        .from(PROFILE_TABLE)
        .update(updates)
        .eq('id', userId)
        .select('*')
        .maybeSingle()

      if (error) throw error

      if (!data) {
        throw new Error(
          'No profile was updated. Check that the profile exists and your Supabase RLS policies allow the authenticated user to update their own profile.',
        )
      }

      return {
        data: normalizeProfile(data),
        error: null,
      }
    } catch (error) {
      return {
        data: null,
        error,
      }
    }
  },

  async deleteProfile(userId) {
    try {
      const client = getClient()

      if (!userId) {
        throw new Error('A user ID is required.')
      }

      const { error } = await client
        .from(PROFILE_TABLE)
        .delete()
        .eq('id', userId)

      if (error) throw error

      return {
        success: true,
        error: null,
      }
    } catch (error) {
      return {
        success: false,
        error,
      }
    }
  },
}

export { normalizeProfile, buildProfileData }
export default profileService
