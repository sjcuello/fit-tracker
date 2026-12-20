import type { Theme } from '@fit-tracker/contracts';
import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('users')
export class User {
  @PrimaryColumn('uuid')
  public id!: string;

  @Column('text', { name: 'auth_issuer' })
  public authIssuer!: string;

  @Column('text', { name: 'auth_subject' })
  public authSubject!: string;

  @Column('text', { name: 'display_name' })
  public displayName!: string;

  @Column('text')
  public timezone!: string;

  @Column('text')
  public theme!: Theme;
}
