// Settings → the paired band and how to let it go (change band-unpair). Unpairing is local: nothing is written to the band.

import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { pairedBand, unpairBand } from './band';
import { Action, Card, Label } from './ui';

export function BandCard() {
  const [paired, setPaired] = useState<boolean>();

  const load = async () => setPaired((await pairedBand()) !== undefined);
  useEffect(() => void load(), []);

  const confirm = () =>
    Alert.alert(
      'Desvincular la pulsera',
      'La app deja de leer la pulsera, también en segundo plano. Lo que ya leyó queda en el teléfono y se sigue enviando.\n\n' +
        'Para volver a vincularla, con esta app o con otra, hay que resetear la pulsera desde su menú, y el reset borra lo que todavía no se leyó.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Desvincular', style: 'destructive', onPress: () => void unpairBand().then(load) },
      ],
    );

  if (paired === undefined) return null;
  return (
    <Card>
      <Label size="note" muted>
        Pulsera
      </Label>
      <Label>{paired ? 'Huawei Band 10 vinculada a este teléfono' : 'No hay una pulsera vinculada. Se vincula desde Diagnóstico.'}</Label>
      {paired && <Action kind="secondary" title="Desvincular la pulsera" onPress={confirm} />}
    </Card>
  );
}
