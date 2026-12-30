# Records the characters of the Unicode properties that `uploadSegment` uses.
#
# Run it with Perl 5.36 or later. Perl reads these sets with `Unicode::UCD`, and
# JavaScript with its regular expressions, so no code is shared:
#
#     perl tools/gates/record-unicode-sets.pl > tools/gates/unicode-sets.json
#
# `oracle-characters.test.ts` compares the answers of Hodos with the list.
# https://perldoc.perl.org/Unicode::UCD
use strict;
use warnings;
use Unicode::UCD;

my @properties = (
    'Bidi_Control',
    'Dash_Punctuation',
    'Default_Ignorable_Code_Point',
    'Format',
    'Noncharacter_Code_Point',
    'Prepended_Concatenation_Mark',
    'White_Space',
);

# The members in hexadecimal, such as `61c 200e-200f`.
sub ranges {
    my ($property) = @_;
    my @limits = Unicode::UCD::prop_invlist($property);
    my @runs;
    while (@limits) {
        my $first = shift @limits;
        my $last = @limits ? shift(@limits) - 1 : 0x10ffff;
        push @runs, $first == $last
            ? sprintf('%x', $first)
            : sprintf('%x-%x', $first, $last);
    }
    return join ' ', @runs;
}

print "{\n";
printf qq(  "source": "Unicode::UCD of Perl %vd",\n), $^V;
printf qq(  "unicode": "%s",\n), Unicode::UCD::UnicodeVersion();
print qq(  "sets": {\n);
print join(",\n", map { sprintf '    "%s": "%s"', $_, ranges($_) } @properties);
print "\n  }\n}\n";
