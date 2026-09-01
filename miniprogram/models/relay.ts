export interface RelayParticipant {
  participantId: string  //每条参与记录唯一id
  openId: string         //编辑此记录的用户
  displayName: string    //用户自定义名字（接龙中展示）
  note?: string          //可选注释
}

export interface RelayEntry {
  entryId: string          //训练项目唯一Id
  training: string         // '五四操场 1k*3@330
  creatorOpenId: string    //开新entry的用户
  participants: RelayParticipant[]
}