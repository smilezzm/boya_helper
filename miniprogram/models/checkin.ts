export interface Training {
  activityId: string      //训练项目
  intensity: string       //训练强度
}

export interface CheckIn {
  checkId: string         //打卡本身的Id
  displayName: string     //打卡中的名字
  openId: string          //对应的用户Id（用于统计打卡），一般是displayName
  training: Training[]
}