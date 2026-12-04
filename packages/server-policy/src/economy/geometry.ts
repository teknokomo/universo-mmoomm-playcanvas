export type MmoommPosition = Readonly<{ x: number; y: number; z: number }>

export const distance3D = (a: MmoommPosition, b: MmoommPosition): number =>
  Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2)
