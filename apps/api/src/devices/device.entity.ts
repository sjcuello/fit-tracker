import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('devices')
export class DeviceEntity {
  @PrimaryColumn('uuid')
  public id!: string;

  @Column('uuid', { name: 'user_id' })
  public userId!: string;

  @Column('text')
  public manufacturer!: string;

  @Column('text')
  public model!: string;

  /** null = unknown. */
  @Column('text', { nullable: true })
  public firmware!: string | null;

  /** null = no name (migration 0006). */
  @Column('text', { nullable: true })
  public nickname!: string | null;

  /** null = paired (migration 0008). */
  @Column('timestamptz', { name: 'unpaired_at', nullable: true })
  public unpairedAt!: Date | null;

  @Column('timestamptz', { name: 'created_at' })
  public createdAt!: Date;

  @Column('timestamptz', { name: 'updated_at' })
  public updatedAt!: Date;
}
