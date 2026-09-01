import type { MemberProfile } from '../models/user'
import { callCloud } from './cloud'

export async function fetchMemberProfile(): Promise<MemberProfile> {
  return callCloud<MemberProfile>('member', { action: 'getProfile' })
}
