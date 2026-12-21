import type { Profile } from '@fit-tracker/contracts';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** The driver returns numeric as text; the contract wants a number, and null stays null. */
const decimal = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

@Entity('user_profiles')
export class UserProfile {
  @PrimaryColumn('uuid', { name: 'user_id' })
  public userId!: string;

  @Column('smallint', { name: 'height_cm', nullable: true })
  public heightCm!: number | null;

  @Column('numeric', { name: 'weight_kg', nullable: true, transformer: decimal })
  public weightKg!: number | null;

  @Column('smallint', { name: 'birth_year', nullable: true })
  public birthYear!: number | null;

  @Column('text', { nullable: true })
  public sex!: Profile['sex'];
}
