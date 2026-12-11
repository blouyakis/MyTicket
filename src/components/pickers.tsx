import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { createElement, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';
import { fmtDate, parseDate, toDateStr } from '../lib/logic';
import { fonts, usePalette } from '../lib/theme';
import { ChevronIcon } from './icons';
import { Button, Input, inputStyle } from './ui';

export type Option = { value: string; label: string };

/* =====================================================================
   Select: the browser's own <select> on the web, a bottom sheet list on phones
   ===================================================================== */

export function Select({
  value,
  options,
  onChange,
  disabled,
  label,
}: {
  value: string;
  options: Option[];
  onChange(v: string): void;
  disabled?: boolean;
  label: string;
}) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  if (Platform.OS === 'web') {
    return createElement(
      'select',
      {
        'aria-label': label,
        value,
        disabled,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        style: {
          ...inputStyle(p, { locked: disabled }),
          appearance: 'auto',
          cursor: disabled ? 'default' : 'pointer',
        },
      },
      options.map((o) => createElement('option', { key: o.value, value: o.value }, o.label)),
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ': ' + (current?.label ?? '')}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          inputStyle(p, { locked: disabled }),
          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
        ]}
      >
        <Text style={{ fontFamily: fonts.body, fontSize: 16, color: p.ink }}>
          {current?.label ?? ''}
        </Text>
        {!disabled ? <ChevronIcon color={p.inkSoft} size={18} /> : null}
      </Pressable>
      <OptionSheet
        open={open}
        title={label}
        options={options}
        selected={value}
        onPick={(v) => {
          onChange(v);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

function OptionSheet({
  open,
  title,
  options,
  selected,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  options: Option[];
  selected: string;
  onPick(v: string): void;
  onClose(): void;
}) {
  const p = usePalette();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: p.scrim }}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View
        style={{
          backgroundColor: p.paper,
          borderTopWidth: 2,
          borderColor: p.ink,
          borderTopLeftRadius: 10,
          borderTopRightRadius: 10,
          maxHeight: '70%',
          paddingBottom: 28,
        }}
      >
        <Text
          style={{
            fontFamily: fonts.serif,
            fontSize: 22,
            color: p.ink,
            padding: 16,
            paddingBottom: 8,
          }}
        >
          {title}
        </Text>
        <FlatList
          data={options}
          keyExtractor={(o) => o.value || '_'}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: item.value === selected }}
              onPress={() => onPick(item.value)}
              style={({ pressed }) => ({
                paddingHorizontal: 16,
                paddingVertical: 14,
                backgroundColor: pressed ? p.water : 'transparent',
                borderTopWidth: 1,
                borderColor: p.rule,
              })}
            >
              <Text
                style={{
                  fontFamily: item.value === selected ? fonts.bodySemi : fonts.body,
                  fontSize: 17,
                  color: p.ink,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

/* =====================================================================
   Combo: type anything, or pick from the full list at any time
   (the fix from the artifact: the list reopens after a choice)
   ===================================================================== */

export function Combo({
  value,
  onChange,
  options,
  placeholder,
  label,
  error,
}: {
  value: string;
  onChange(v: string): void;
  options: string[];
  placeholder?: string;
  label: string;
  error?: boolean;
}) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const q = value.trim().toLowerCase();
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
  };
  const showAll = () => {
    cancelClose();
    setFiltering(false);
    setOpen(true);
  };
  // After a choice, let go of focus, so tapping the box again always reopens the full list.
  const choose = (item: string) => {
    onChange(item);
    setOpen(false);
    inputRef.current?.blur();
  };
  const list = !filtering || !q ? options : options.filter((o) => o.toLowerCase().includes(q));
  const show = open && list.length > 0;

  return (
    <View>
      <View>
        <Input
          ref={inputRef}
          accessibilityLabel={label}
          value={value}
          placeholder={placeholder}
          error={error}
          autoCorrect={false}
          onChangeText={(t) => {
            onChange(t);
            setFiltering(true);
            setOpen(true);
          }}
          onFocus={showAll}
          onPressIn={() => {
            if (!open) showAll();
          }}
          onBlur={() => {
            cancelClose();
            blurTimer.current = setTimeout(() => setOpen(false), 150);
          }}
          style={{ paddingRight: 46 }}
        />
        {options.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Show all ' + label.toLowerCase() + ' options'}
            onPress={() => {
              setFiltering(false);
              setOpen((o) => !o);
            }}
            style={{
              position: 'absolute',
              right: 1,
              top: 1,
              bottom: 1,
              width: 44,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ChevronIcon color={p.inkSoft} size={18} />
          </Pressable>
        ) : null}
      </View>
      {show ? (
        <View
          accessibilityRole="list"
          style={{
            marginTop: 2,
            borderWidth: 1.5,
            borderColor: p.ink,
            borderRadius: 4,
            backgroundColor: p.card,
            maxHeight: 230,
            overflow: 'hidden',
          }}
        >
          <FlatList
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            data={list}
            keyExtractor={(o) => o}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => choose(item)}
                style={({ pressed }) => ({
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                  backgroundColor: pressed ? p.water : 'transparent',
                })}
              >
                <Text
                  style={{
                    fontFamily: item === value ? fonts.bodySemi : fonts.body,
                    fontSize: 16,
                    color: p.ink,
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            )}
          />
        </View>
      ) : null}
    </View>
  );
}

/* =====================================================================
   DateField: 'YYYY-MM-DD' or ''. The browser's date input on the web,
   the system date picker on phones, with a way to clear it.
   ===================================================================== */

export function DateField({
  value,
  onChange,
  label,
  error,
}: {
  value: string;
  onChange(v: string): void;
  label: string;
  error?: boolean;
}) {
  const p = usePalette();
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDraft, setIosDraft] = useState<Date>(new Date());

  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'date',
      'aria-label': label,
      value,
      onChange: (e: { target: { value: string } }) => onChange(e.target.value),
      style: { ...inputStyle(p, { error }), width: '100%', boxSizing: 'border-box' },
    });
  }

  const current = parseDate(value) ?? new Date();
  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        onValueChange: (_e, d) => onChange(toDateStr(d)),
      });
    } else {
      setIosDraft(current);
      setIosOpen(true);
    }
  };

  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ': ' + (value ? fmtDate(value) : 'not set')}
        onPress={openPicker}
        style={[inputStyle(p, { error }), { flex: 1, justifyContent: 'center' }]}
      >
        <Text style={{ fontFamily: fonts.body, fontSize: 16, color: value ? p.ink : p.inkSoft }}>
          {value ? fmtDate(value) : 'Choose a date'}
        </Text>
      </Pressable>
      {value ? <Button small variant="line" label="Clear" onPress={() => onChange('')} /> : null}
      {Platform.OS === 'ios' ? (
        <Modal
          visible={iosOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setIosOpen(false)}
        >
          <Pressable
            style={{ flex: 1, backgroundColor: p.scrim }}
            onPress={() => setIosOpen(false)}
          />
          <View
            style={{
              backgroundColor: p.paper,
              padding: 16,
              paddingBottom: 34,
              borderTopWidth: 2,
              borderColor: p.ink,
            }}
          >
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: p.ink }}>{label}</Text>
            <DateTimePicker
              value={iosDraft}
              mode="date"
              display="inline"
              accentColor={p.magenta}
              themeVariant={undefined}
              onValueChange={(_e, d) => setIosDraft(d)}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <Button variant="line" label="Cancel" onPress={() => setIosOpen(false)} />
              <Button
                label="Done"
                onPress={() => {
                  onChange(toDateStr(iosDraft));
                  setIosOpen(false);
                }}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
