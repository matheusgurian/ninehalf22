import { Ionicons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardTypeOptions,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
    ViewStyle,
} from 'react-native';

// --- INTERFACES ---

interface DarkInputProps {
  label: string;
  value: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  editable?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  maxLength?: number;
  multiline?: boolean;
  numberOfLines?: number;
  style?: ViewStyle;
  error?: string;
}

interface DarkButtonProps {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

interface DarkSelectProps {
  label: string;
  value: string;
  placeholder?: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  subValue?: string;
}

// --- COMPONENTES ---

export const DarkInput = memo(({ 
  label, 
  value, 
  onChangeText, 
  placeholder, 
  keyboardType = "default", 
  secureTextEntry = false,
  editable = true, 
  icon, 
  maxLength,
  multiline = false,
  numberOfLines = 1,
  style,
  error
}: DarkInputProps) => {
  const [isFocused, setIsFocused] = useState(false);
  
  return (
    <View style={[styles.container, style]}>
      <Text style={[
        styles.label, 
        isFocused && styles.labelFocused,
        !editable && styles.labelDisabled,
        !!error && styles.labelError
      ]}>
        {label}
      </Text>
      <View style={[
        styles.inputWrapper,
        isFocused && styles.wrapperFocused,
        !editable && styles.wrapperDisabled,
        !!error && styles.wrapperError,
        multiline && { alignItems: 'flex-start' }
      ]}>
        {icon && (
          <Ionicons 
            name={icon} 
            size={20} 
            color={error ? "#EF4444" : isFocused ? "#F59E0B" : editable ? "#64748B" : "#475569"} 
            style={[styles.icon, multiline && { marginTop: 12 }]}
          />
        )}
        <TextInput
          style={[
            styles.input,
            !editable && styles.inputDisabled,
            multiline && { height: numberOfLines * 24, textAlignVertical: 'top', paddingTop: 12 }
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          editable={editable}
          placeholderTextColor="#475569"
          maxLength={maxLength}
          multiline={multiline}
          numberOfLines={numberOfLines}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
});

export const DarkSelect = memo(({ label, value, placeholder, onPress, icon, subValue }: DarkSelectProps) => (
  <View style={styles.container}>
    <Text style={styles.label}>{label}</Text>
    <Pressable 
      style={({ pressed }) => [
        styles.inputWrapper, 
        styles.selectWrapper,
        pressed && { backgroundColor: 'rgba(255,255,255,0.08)' }
      ]} 
      onPress={onPress}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        {icon && <Ionicons name={icon} size={20} color="#0EA5E9" style={styles.icon} />}
        <View style={{ flex: 1 }}>
          <Text style={[styles.inputText, !value && styles.placeholderText]} numberOfLines={1}>
            {value || placeholder || "Selecionar"}
          </Text>
          {subValue && <Text style={styles.subText}>{subValue}</Text>}
        </View>
      </View>
      <Ionicons name="chevron-down" size={20} color="#64748B" />
    </Pressable>
  </View>
));

export const DarkButton = memo(({ 
  title, 
  onPress, 
  icon, 
  variant = 'primary', 
  loading = false, 
  disabled = false,
  style 
}: DarkButtonProps) => {
  
  const getVariantStyle = () => {
    if (disabled) return styles.btnDisabled;
    switch (variant) {
      case 'secondary': return styles.btnSecondary;
      case 'danger': return styles.btnDanger;
      case 'success': return styles.btnSuccess;
      default: return styles.btnPrimary; // Laranja padrão
    }
  };

  const getTextStyle = () => {
    if (disabled) return styles.btnTextDisabled;
    if (variant === 'secondary') return styles.btnTextSecondary;
    return styles.btnTextPrimary;
  };

  const getIconColor = () => {
    if (disabled) return '#64748B';
    if (variant === 'secondary') return '#F59E0B';
    return '#FFFFFF';
  };

  return (
    <Pressable 
      style={({ pressed }) => [
        styles.button,
        getVariantStyle(),
        pressed && !disabled && styles.btnPressed,
        style
      ]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getIconColor()} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={getIconColor()} style={{ marginRight: 8 }} />}
          <Text style={[styles.btnText, getTextStyle()]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
});

// --- ESTILOS ---
const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 6,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  labelFocused: {
    color: '#F59E0B',
  },
  labelDisabled: {
    color: '#475569',
  },
  labelError: {
    color: '#EF4444',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  selectWrapper: {
    padding: 12,
    justifyContent: 'space-between',
  },
  wrapperFocused: {
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
  },
  wrapperDisabled: {
    backgroundColor: '#0F172A',
    borderColor: 'transparent',
  },
  wrapperError: {
    borderColor: '#EF4444',
  },
  icon: {
    paddingLeft: 12,
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingRight: 12,
    fontSize: 15,
    color: '#fff',
    fontWeight: '500',
  },
  inputText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: '500',
  },
  placeholderText: {
    color: '#64748B',
  },
  subText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  inputDisabled: {
    color: '#64748B',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 11,
    marginTop: 4,
    marginLeft: 4,
  },

  // Button Styles
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    elevation: 2,
  },
  btnPrimary: {
    backgroundColor: '#F59E0B', // Laranja
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  btnSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  btnDanger: {
    backgroundColor: '#EF4444',
  },
  btnSuccess: {
    backgroundColor: '#10B981',
  },
  btnDisabled: {
    backgroundColor: '#334155',
    shadowOpacity: 0,
    borderWidth: 0,
  },
  btnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  btnTextPrimary: {
    color: '#FFFFFF',
  },
  btnTextSecondary: {
    color: '#F59E0B',
  },
  btnTextDisabled: {
    color: '#94A3B8',
  },
});